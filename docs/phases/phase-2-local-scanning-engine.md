# Phase 2: Local Scanning Engine (Offscreen OCR + QR + Validation Rules)

**Goal:** Mengimplementasikan preprocessing gambar, ekstraksi teks+bounding box OCR, pemindaian QR/barcode, dan mesin validasi PII/kredensial berpresisi tinggi **100% lokal** di dalam Offscreen Document Sensorin.

---

## Prasyarat
- Phase 1 lulus Verification Gate.
- Seluruh fungsi engine harus murni (bebas ketergantungan `chrome.*` di dalam `src/engine/rules/` & `src/engine/preprocess.ts`) agar dapat diuji penuh oleh `vitest`.

---

## Rincian Tugas

### 2.1 Bundel Aset WASM & Bahasa Lokal (Zero CDN)
- Instal `tesseract.js` dan `zxing-wasm` (serta `jsqr` sebagai fallback ringan bila diperlukan).
- Tambahkan script setup (mis. `scripts/copy-ocr-assets.mjs`) untuk menyalin ke `public/ocr/`:
  - `worker.min.js`
  - `tesseract-core-simd.wasm.js` (dan `.wasm` terkait)
  - `eng.traineddata.gz` & `ind.traineddata.gz`
  - file `.wasm` dari `zxing-wasm` ke `public/qr/`
- Pastikan tidak ada satu pun URL CDN (`unpkg`, `jsdelivr`, `tessdata.projectnaptha.com`) yang direferensikan.

### 2.2 Image Preprocessor (`src/engine/preprocess.ts`)
- Menerima Base64 Data URL / `Blob`, merender ke Canvas / `OffscreenCanvas`:
  - Menolak atau men-downscale secara aman gambar super besar (>15 MB / dimensi ekstrem).
  - Downscale proporsional bila `width > 1600px` dan mengembalikan `{ canvas, originalWidth, originalHeight, scaleX, scaleY }` agar seluruh `BoundingBox` dapat dipetakan ulang secara presisi ke koordinat gambar asli.
  - Sediakan pass opsional *grayscale + contrast boost* khusus untuk akurasi OCR tanpa mengubah gambar berwarna asli yang dipakai untuk redaksi/penyimpanan.

### 2.3 Modular OCR & QR Adapters (`src/engine/ocr/` & `src/engine/qr/`)
- **`OcrEngine` interface (`src/engine/ocr/types.ts`):**
  - Mengembalikan `{ fullText: string; words: Array<{ text: string; confidence: number; bbox: BoundingBox }> }`.
- **`TesseractOcrEngine` (`src/engine/ocr/tesseract-adapter.ts`):**
  - Singleton worker reuse dengan *lazy initialization*.
  - `workerBlobURL: false`, memuat seluruh path via `chrome.runtime.getURL('ocr/...')`.
  - Idle timer (`90_000ms`) yang otomatis memanggil `terminate()` untuk menghemat RAM, dan melakukan re-init bersih saat pemindaian berikutnya masuk.
- **`QrScanner` (`src/engine/qr/zxing-adapter.ts`):**
  - Mendeteksi QR, PDF417, dan Aztec secara lokal menggunakan `zxing-wasm` (dengan fallback `jsQR` opsional), mengembalikan teks terdekode + `BoundingBox` dari sudut (*position points*).

### 2.4 Detection & Validation Engine (`src/engine/rules/`)
Bangun dengan pola *Rule Registry* (`src/engine/rules/registry.ts`) dan validator murni (`src/engine/rules/validators/`):

1. **Indonesian PII (`id-pii.rule.ts`):**
   - **NIK (16 digit):** Validasi 6-digit kode wilayah + `DDMMYY` (`DD` 01–31 pria atau 41–71 wanita, `MM` 01–12, validasi tanggal kalender) + 4-digit nomor urut. Naikkan skor *confidence* bila ada kata kunci konteks (`NIK`, `KTP`, `PROVINSI`, `KABUPATEN`, `KOTA`). Tolak deretan 16 digit acak tanpa tanggal valid.
   - **No. KK (16 digit):** Format 16 digit + kedekatan konteks (`KARTU KELUARGA`, `NO. KK`, `KEPALA KELUARGA`).
   - **NPWP:** Format 15 digit (`XX.XXX.XXX.X-XXX.XXX`) dan 16 digit dengan konteks `NPWP`/`DJP`.
   - **Passport MRZ:** Format ICAO 2 baris × 44 karakter mengandung `<<<` dengan verifikasi *check-digit* ICAO.
2. **Financial (`financial.rule.ts`):**
   - **Kartu Kredit/Debit:** 13–19 digit yang lolos **algoritma Luhn**.
   - **OTP / PIN:** 4–6 digit dalam jendela kedekatan kata kunci (`OTP`, `KODE VERIFIKASI`, `JANGAN BERIKAN`, `PIN`).
   - **Crypto Seed Phrase:** 12 atau 24 kata berurutan yang seluruhnya cocok dengan wordlist BIP-39 Bahasa Inggris yang dibundel lokal (`bip39-wordlist.ts`).
3. **Developer Credentials (`credential.rule.ts`):**
   - Prefixed keys: AWS (`AKIA`/`ASIA`), OpenAI (`sk-`), GitHub (`ghp_`, `github_pat_`), Google (`AIza`), Stripe (`sk_live_`), Telegram Bot tokens, Midtrans (`Mid-server-`), Xendit (`xnd_production_`).
   - JWT (`eyJ...` 3 segmen base64url), Private Key headers (`-----BEGIN ... PRIVATE KEY-----`), DB Connection Strings (`postgres://`, `mongodb+srv://`, `mysql://`, `redis://`).
   - Pola `.env` (`PASSWORD=`, `SECRET=`, `API_KEY=`, `TOKEN=`) yang disaring dengan helper **Shannon entropy** untuk menekan *false positive* pada placeholder (`YOUR_API_KEY`, `changeme`).
4. **QR Threats (`qr-threat.rule.ts`):**
   - `otpauth://`, `otpauth-migration://`, pola QR login sesi WhatsApp/Discord/Telegram, dan string boarding pass PDF417/Aztec (`M1...`).
5. **Bounding Box Mapping & Secret Masking (`bbox-mapper.ts`, `src/shared/mask.ts`):**
   - Petakan setiap token/temuan ke `BoundingBox` kata OCR terkait (atau sudut QR) dalam skala koordinat gambar asli.
   - Hasilkan `maskedValue` aman (`3273********0002`, `sk-proj-****9xA`) dan pastikan nilai mentah tidak pernah bocor keluar dari `ScanPipeline`.

### 2.5 Unit Tests (`tests/rules/` & `tests/engine/`)
- Tulis unit test `vitest` menyeluruh untuk:
  - NIK (tanggal pria, tanggal wanita `+40`, tanggal tidak valid seperti 31 Feb, 16 digit acak).
  - No. KK, NPWP 15/16 digit, Passport MRZ check-digit.
  - Luhn algorithm (valid & invalid), OTP proximity, BIP-39 12/24 kata vs kalimat biasa.
  - Shannon entropy, prefixed API keys, JWT, `.env` placeholder vs secret nyata.
  - QR threat patterns dan `maskSensitiveValue()`.

---

## Deliverables
- `public/ocr/*`, `public/qr/*`, `scripts/copy-ocr-assets.mjs`
- `src/engine/preprocess.ts`, `src/engine/pipeline.ts`
- `src/engine/ocr/types.ts`, `src/engine/ocr/tesseract-adapter.ts`
- `src/engine/qr/types.ts`, `src/engine/qr/zxing-adapter.ts`
- `src/engine/rules/*` + `src/shared/mask.ts`
- `tests/rules/*`, `tests/engine/*`

---

## Verification Gate
1. `npm run typecheck` dan `npm test` (`vitest`) lulus 100%.
2. `npm run build` lulus tanpa error dan seluruh aset WASM/traineddata tersalin ke `.output/chrome-mv3/`.
3. Uji pemindaian Offscreen pada 3 sampel gambar (mock KTP, screenshot `.env`, dan gambar bersih): akurasi deteksi & koordinat `BoundingBox` tepat, **0 false positive** pada gambar bersih, **0 request eksternal** di tab Network.
