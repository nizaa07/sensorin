# Phase 8 (Rencana Pengembangan): Pemindaian PDF Lokal & Auto-Blur Wajah (Selfie dengan KTP / KTP Terbalik)

**Goal:** Menambahkan dua kapabilitas proteksi tingkat lanjut ke **Sensorin** dengan tetap menjaga prinsip **100% lokal di perangkat** (nol CDN, nol server eksternal):
1. **Pemindaian File PDF Lokal** sebelum unggahan (`drop` & `input[type="file"]`).
2. **Deteksi Wajah & Selfie-dengan-KTP (*e-KYC*)**, termasuk penanganan **KTP terbalik/miring** serta **Auto-Blur Wajah** saat tombol **Sensor & Kirim** ditekan.

---

## Bagian A: Pemindaian Dokumen PDF Lokal

### A.1 Dependensi & Bundel Lokal (Zero CDN)
- Instal `pdfjs-dist` (untuk render & ekstraksi teks PDF lokal) dan opsional `pdf-lib` (untuk membangun ulang PDF tersensor pada tombol *Sensor & Kirim*).
- Salin `pdf.worker.min.mjs` ke `public/pdf/pdf.worker.min.mjs` via `scripts/copy-ocr-assets.mjs` dan muat menggunakan `chrome.runtime.getURL('pdf/pdf.worker.min.mjs')`.

### A.2 Intersepsi & Pengiriman Payload PDF
- Di `entrypoints/content/interceptor.ts`:
  - Perluas filter `extractSupportedFiles` pada event `drop` dan `change` (`input[type="file"]`) untuk menerima `application/pdf` / `.pdf` selain `image/*`.
  - Tetapkan batas ukuran aman (mis. maks `15 MB` per file PDF agar port IPC dan RAM Offscreen tetap stabil).
  - Tambahkan aksi baru `SCAN_PDF` pada protokol long-lived Port di `src/shared/messaging.ts`.

### A.3 Pipeline Pemindaian Hybrid (Text Layer + OCR Halaman)
Di Offscreen Document (`src/engine/pdf-scanner.ts`):
1. Muat PDF dari `ArrayBuffer` / Base64 dengan `pdfjs-dist`.
2. Iterasi hingga `MAX_PDF_PAGES = 3` (halaman awal — tempat scan KTP/NPWP/kontrak biasanya berada; dapat dikonfigurasi).
3. Untuk setiap halaman:
   - **Jalur Cepat (Digital PDF):** Ekstrak teks native lewat `page.getTextContent()` dan jalankan `runDetectionRules` (< 20ms).
   - **Jalur Gambar (Scanned PDF):** Render halaman ke Canvas (skala `1.5x`, maks lebar `1280px`) lalu jalankan `ScanPipeline` (PaddleOCR ONNX + `ZxingQrScanner`).
4. Gabungkan temuan seluruh halaman dengan tambahan metadata `pageNumber` untuk ditampilkan di modal konfirmasi.

### A.4 Opsi Aksi pada Modal PDF
- **Batalkan:** Membatalkan unggahan PDF (`blocked`).
- **Tetap Kirim (Mode Middle):** Mengirim ulang `File` PDF asli (`bypassed`).
- **Sensor & Kirim:** Merender halaman PDF yang terdampak ke Canvas → menutup area `BoundingBox` sensitif → menyusun ulang menjadi file PDF tersensor (`sensorin_redacted_<name>.pdf`) via `pdf-lib` lokal.

---

## Bagian B: Deteksi Wajah & Selfie dengan KTP (Termasuk KTP Terbalik)

### B.1 Model Deteksi Wajah Lokal (`FaceDetector` Interface)
- Karena `onnxruntime-web` (`executionProviders: ['wasm']`) sudah terpasang di **Sensorin**, tambahkan model deteksi wajah ONNX ultra-ringan seperti **UltraFace (`version-RFB-320.onnx`, ~1.2 MB)** atau **BlazeFace ONNX** ke `public/vision/face-det.ort`.
- Buat antarmuka modular `FaceDetector` di `src/engine/vision/face-detector.ts`:
  - Input: `HTMLCanvasElement` (RGB downscaled `<= 1280px`).
  - Output: `Array<{ bbox: BoundingBox; confidence: number }>`.
  - Mampu mendeteksi baik **wajah besar (selfie)** maupun **pasfoto kecil di dalam KTP**.

### B.2 Penanganan KTP Terbalik / Miring (`0° / 90° / 180° / 270°`)
Foto *selfie* memegang KTP dengan kamera depan sering menghasilkan kartu **terbalik 180°** atau **miring 90°/270°**, yang membuat OCR biasa gagal membaca NIK:
1. **Deteksi Orientasi Otomatis:**
   - Gunakan model orientasi ringan **`PP-LCNet_x1_0_doc_ori.onnx`** (sudah didukung langsung oleh `ppu-paddle-ocr` via `orientation` option!) atau jalankan rotasi terarah `180°` (serta `90°`/`270°` bila orientasi belum terbaca) di Canvas Offscreen ketika terdeteksi wajah selfie namun OCR `0°` belum menemukan NIK.
2. **Pemetaan Balik Koordinat `BoundingBox`:**
   - Jika temuan NIK ditemukan pada salinan Canvas yang diputar (`angle = 90 | 180 | 270`), konversikan kembali `BoundingBox` ke sistem koordinat gambar asli sebelum dikirim ke Content Script.
   - Dengan begitu, kotak overlay pada `ConfirmModal` dan blok sensor pada `redactImageFile` tetap menutup posisi NIK yang persis benar di foto asli (tanpa memutar balik foto pengguna).

### B.3 Deteksi Gabungan "Selfie + KTP" & Auto-Blur Wajah
- **Klasifikasi Risiko (UU PDP Pasal 4 & NIST SP 800-122):**
  - Foto *selfie e-KYC* (terdeteksi `wajah >= 1` **DAN** `NIK/KTP` atau `>= 2 wajah` pada konteks kartu identitas) diklasifikasikan sebagai **`id-selfie-ktp`** dengan tingkat risiko **`high`** karena menggabungkan data biometrik wajah dengan pengenal unik nasional.
- **Perilaku Auto-Blur Wajah:**
  - Tambahkan pengaturan di Dashboard:
    - `scanPdfUploads: boolean` (Pindai file PDF sebelum diunggah)
    - `detectSelfieKtp: boolean` (Deteksi foto selfie dengan KTP & koreksi orientasi)
    - `autoBlurFaces: boolean` (Ikut sensor seluruh wajah yang terdeteksi saat menekan *Sensor & Kirim*)
  - Ketika **Sensor & Kirim** ditekan, `redactImageFile()` menutup **kotak teks sensitif (NIK/NPWP/dll.) sekaligus kotak seluruh wajah** yang terdeteksi.

---

## Perkiraan Dampak Ukuran & Performa
- **Penambahan Ukuran Bundle:**
  - `pdfjs-dist` + `pdf-lib`: ~`1.5–2.2 MB`
  - Model Face Detection (`UltraFace` / `BlazeFace` ONNX): ~`1.2–2.0 MB`
  - Model Orientasi (`PP-LCNet_doc_ori` opsional): ~`6 MB` (bisa diganti rotasi Canvas terarah `180°` jika ingin tetap hemat ukuran).
- **Performa:**
  - PDF digital: ~`< 50ms` per halaman.
  - Selfie + KTP terbalik: ~`1.5–3 detik` di Offscreen WASM (masih jauh di bawah batas timeout `45 detik`).
