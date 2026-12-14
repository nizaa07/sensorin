# Phase 6: Hardening, Edge Cases & Production Verification

**Goal:** Menguji ketahanan **Sensorin** pada aplikasi web modern (SPA & editor kompleks), menghilangkan potensi kebocoran memori, menjalankan audit keamanan menyeluruh, dan menghasilkan build Chrome MV3 yang siap produksi.

---

## Prasyarat
- Phase 1–5 seluruhnya lulus Verification Gate.
- Siapkan checklist keamanan di [docs/SECURITY.md](../SECURITY.md) § 5.

---

## Rincian Tugas

### 6.1 Kompatibilitas SPA & Editor Kompleks
- Audit dan sempurnakan mekanisme `DataTransfer` re-dispatch di `entrypoints/content/redispatch.ts` dan `interceptor.ts` pada editor modern (React, Vue, ProseMirror, Lexical):
  - Target standar: `<input type="file">`, `<textarea>`.
  - Target `contenteditable` / SPA nyata: GitHub comment box, ChatGPT, Discord, WhatsApp Web, Slack.
- **Multi-File & Mixed-Type Batch Handling:**
  - Ketika pengguna menjatuhkan (*drop*) atau memilih beberapa file sekaligus (mis. 2 gambar + 1 PDF), pindai seluruh file gambar dalam batch secara berurutan/terkontrol.
  - File non-gambar diteruskan dengan aman tanpa merusak unggahan batch, dan jika satu gambar dalam batch disensor (*Sensor & Kirim*), rakit ulang `DataTransfer` dengan file gambar tersensor + file lain yang lolos.

### 6.2 Performa & Kebersihan Memori (*Memory Hygiene*)
- Audit seluruh pembuatan `URL.createObjectURL(...)` di Content Script Overlay dan Options Vault: pastikan `URL.revokeObjectURL(...)` selalu dipanggil saat modal ditutup, drawer berganti, Vault dikunci, atau komponen di-unmount.
- Verifikasi idle termination Tesseract worker (`60–120` detik inaktif) di Offscreen Document benar-benar membebaskan RAM dan dapat melakukan re-init mulus pada pemindaian berikutnya.
- Verifikasi penanganan gambar berukuran besar (>15 MB atau resolusi ekstrem): downscale aman di Canvas sebelum serialisasi agar messaging port tidak pernah melebihi batas payload atau membuat tab hang.

### 6.3 Audit Keamanan Menyeluruh
- Jalankan seluruh item pada [docs/SECURITY.md](../SECURITY.md) § 5:
  - Pastikan nol `console.log` teks hasil OCR, `findings` plaintext, atau `Base64` gambar di production build.
  - Verifikasi `.output/chrome-mv3/manifest.json`: minimal permissions, CSP WASM tepat, dan nol referensi skrip/font/WASM eksternal.
  - Verifikasi Network tab di DevTools menunjukkan **0 request eksternal** selama siklus pemindaian penuh.
  - Verifikasi klik **"Kunci Sekarang"**, idle timeout, maupun menutup tab Options langsung mengosongkan `privateKey` dan array riwayat terdekripsi dari state reaktif Vue.

### 6.4 Dokumentasi Produksi (`README.md`)
- Perbarui `README.md` final mencakup:
  - Ringkasan arsitektur (Content ↔ Background ↔ Offscreen ↔ Zero-Knowledge Vault).
  - Langkah instalasi & build lokal (`npm install && npm run build`).
  - Cara memuat ekstensi unpacked (`.output/chrome-mv3`) di `chrome://extensions`.
  - Panduan singkat mengganti `TesseractOcrEngine` dengan ONNX/PaddleOCR di masa depan melalui kontrak `OcrEngine`.

---

## Verification Gate (Final Release)
1. `npm run typecheck`, `npm test`, dan `npm run build` semuanya lulus dengan **0 error & 0 warning**.
2. Jalankan checklist QA manual menyeluruh:
   - [ ] Mode **Strict**: memblokir KTP/API key, tidak ada tombol bypass mentah, sub-opsi `strictAllowAutoBlur` bekerja sesuai pengaturan.
   - [ ] Mode **Middle**: **Batalkan** (tidak terunggah, log `blocked`), **Sensor & Kirim** (terunggah tersensor tanpa EXIF, log `redacted`), **Tetap Kirim** (terunggah asli, log `bypassed`).
   - [ ] Mode **Low**: unggahan tidak terhambat, toast peringatan muncul, log `notified` tersimpan terenkripsi.
   - [ ] **Whitelist**: mengaktifkan whitelist situs langsung melewatkan pemindaian tanpa reload.
   - [ ] **Vault Lifecycle**: Setup Master Password → deteksi saat terkunci → inspeksi IndexedDB (ciphertext saja) → salah password ditolak → benar password membuka gambar (blur default + toggle asli + toggle bbox) → ganti Master Password → auto-lock & Kunci Sekarang.
   - [ ] **Multi-file & SPA**: paste/drop pada editor modern berjalan tanpa *infinite loop*.
