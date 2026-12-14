# Sensorin — Known Issues & Investigation Log

## ISSUE-001: Timeout saat Memindai Screenshot Potongan KTP Bagian Atas + NIK
- **Status:** Resolved (Phase 6)
- **Ditemukan pada:** Phase 3 (Uji manual paste gambar)
- **Gejala:**
  - Foto KTP utuh 1 kartu terbaca normal dan memicu modal deteksi Sensorin.
  - Foto/screenshot non-KTP (bersih) lolos dan ter-paste normal.
  - Screenshot potongan KTP hanya bagian atas dan NIK saja mengalami pemindaian lama hingga memicu `MessagingTimeoutError` (*"Waktu tunggu pemindaian Sensorin habis."*).
- **Akar Masalah & Perbaikan:**
  1. `tesseract.js` menggunakan `PSM.AUTO` yang melakukan analisis tata letak blok/kolom berlebih pada tekstur biru e-KTP; diubah ke `PSM.SPARSE_TEXT` (`11`) di `src/engine/ocr/tesseract-adapter.ts`.
  2. `zxing-wasm` (`tryHarder` + `tryRotate`) dibatasi timeout `1.500ms` di `src/engine/pipeline.ts` agar area bertekstur tanpa QR tidak memblokir CPU.

## ISSUE-002: `Extension context invalidated` setelah Reload Ekstensi tanpa Refresh Tab
- **Status:** Resolved
- **Gejala:** Setelah klik *Reload* di `chrome://extensions`, tab web yang sudah terbuka sebelumnya masih menjalankan content script lama sehingga `chrome.runtime.connect` melempar `Extension context invalidated.`.
- **Perbaikan:** Menambahkan guard `if (!chrome.runtime?.id) return;` di `entrypoints/content/interceptor.ts` agar content script lama yang sudah yatim tidak memblokir input, serta pesan Bahasa Indonesia yang jelas jika terjadi saat transisi reload.

