# Sensorin

**Sensorin** adalah ekstensi Google Chrome (*Manifest V3*) berbasis **100% lokal (*on-device*)** untuk **Browser Data Loss Prevention (DLP)**. Sensorin memindai **gambar/screenshot** (*paste*, *drag-and-drop*, *file upload*) serta **teks clipboard** (`Ctrl+V`) secara langsung di browser untuk mendeteksi dan menyensor data sensitif sebelum terkirim ke internet—tanpa pernah mengirimkan gambar atau teks pengguna ke server eksternal.

---

## Fitur Utama

- **100% Pemrosesan Lokal (*Zero Network*):** Seluruh mesin OCR, deteksi wajah, pemindai QR, dan aturan validasi berjalan offline di dalam browser melalui MV3 Offscreen Document.
- **Pemindaian Gambar & Teks Clipboard:** Menangkap unggahan gambar dan teks yang ditempel (`Ctrl+V`) secara *real-time* di situs non-whitelist.
- **Deteksi Selfie dengan KTP (*e-KYC*) & Auto-Blur Wajah:** Mendeteksi wajah dan otomatis memulihkan orientasi KTP yang terbalik/miring (`180° / 90° / 270°`), serta ikut menyensor wajah saat tombol **Sensor & Kirim** ditekan.
- **3 Mode Penegakan:**
  - **Strict:** Memblokir keras unggahan/paste sensitif tanpa tombol bypass mentah.
  - **Middle:** Menahan unggahan, menampilkan *bounding box* temuan, dan menawarkan **Sensor & Kirim** 1-klik (menghapus metadata EXIF/GPS secara lokal).
  - **Low:** Mengizinkan unggahan berjalan sambil menampilkan peringatan lokal.
- **Zero-Knowledge History Vault:** Riwayat deteksi beserta screenshot mentahnya dienkripsi *at-rest* di IndexedDB (`sensorin_vault`) menggunakan Web Crypto API (`RSA-OAEP` 2048-bit + `AES-GCM` 256-bit + `PBKDF2` 600.000 iterasi) dan hanya dapat dibuka dengan Master Password/PIN.
- **Dashboard & Popup Lengkap:** Pengaturan cepat dari Popup, serta Dashboard dengan tab **Pengaturan Mode & Deteksi**, **Riwayat Deteksi**, **Keamanan & Sandi**, **Panduan Risiko**, dan **Cara Kerja** interaktif.

---

## Cakupan Deteksi

1. **Identitas Indonesia (`id_pii`):** NIK 16 digit (validasi kode wilayah & tanggal lahir pria/wanita), Nomor KK, NPWP (15 & 16 digit), Passport MRZ (ICAO 2-line check-digit), serta **Selfie dengan KTP (`id-selfie-ktp`)**.
2. **Finansial (`financial`):** Nomor Kartu Kredit/Debit (validasi **Luhn** + konteks kartu/bank Indonesia), kode OTP/PIN kontekstual, serta *Crypto Seed Phrase* (BIP-39 12/24 kata).
3. **Kredensial Developer (`credential`):** API Keys (AWS, OpenAI, GitHub, Google, Stripe, Telegram, Midtrans, Xendit), JWT, `Authorization: Bearer`, Private Key (`BEGIN ... PRIVATE KEY`), DB Connection Strings, dan variabel `.env` berbasis *Shannon entropy*.
4. **QR & Barcode Sensitif (`qr_code`):** `otpauth://`, `otpauth-migration://`, QR login sesi (WhatsApp/Discord/Telegram), dan *boarding pass* (PDF417/Aztec).

---

## Arsitektur Singkat

```text
Webpage (paste / drop / file input)
  │  [Content Script: interceptor.ts + Shadow DOM UI]
  │  DataURL (<=1280px) via long-lived Port
  ▼
Background Service Worker (background.ts)
  │  1. Membaca settings/enabledCategories dari chrome.storage
  │  2. Mengelola Offscreen Document secara idempoten
  │  3. Mengenkripsi riwayat ke IndexedDB (Zero-Knowledge Vault)
  ▼
MV3 Offscreen Document (offscreen/main.ts)
  │  ScanPipeline:
  │    - OnnxPaddleOcrEngine (PaddleOCR ONNX)
  │    - OnnxUltraFaceDetector (UltraFace ONNX) + Orientasi 90°/180°/270°
  │    - ZxingQrScanner (zxing-wasm)
  │    - Rule Engine (Luhn, NIK, Entropy, Context)
```

---

## Cara Instalasi

### Opsi 1: Build dari Source (Untuk Developer)

Prasyarat: **Git** dan **Node.js >= 20**.

```bash
# 1. Clone repository
git clone https://github.com/<username>/sensorin.git
cd sensorin

# 2. Instal dependensi
npm install

# 3. Verifikasi typecheck, unit test, dan build produksi MV3
npm run typecheck
npm test
npm run build
```

Memuat ekstensi di Google Chrome:
1. Buka `chrome://extensions` dan aktifkan **Developer mode** (pojok kanan atas).
2. Klik **Load unpacked** lalu pilih folder `.output/chrome-mv3`.

### Opsi 2: Menggunakan Paket ZIP (Tanpa Install Node.js)

1. Unduh atau salin arsip hasil build (`npm run zip` menghasilkan file `.zip` di `.output/`).
2. Ekstrak file `.zip` ke sebuah folder di komputer Anda.
3. Buka `chrome://extensions`, aktifkan **Developer mode**, klik **Load unpacked**, lalu pilih folder hasil ekstrak (yang berisi `manifest.json`).

---

## Mengganti Engine OCR

Mesin OCR diabstraksikan di balik kontrak `OcrEngine` pada [src/engine/ocr/types.ts](./src/engine/ocr/types.ts):

```ts
export interface OcrEngine {
  readonly name: string;
  init(): Promise<void>;
  recognize(imageSource: HTMLCanvasElement | string): Promise<OcrResult>;
  terminate(): Promise<void>;
}
```

Saat ini Sensorin menggunakan `OnnxPaddleOcrEngine` di [src/engine/ocr/paddle-onnx-adapter.ts](./src/engine/ocr/paddle-onnx-adapter.ts) yang diinisialisasi pada [entrypoints/offscreen/main.ts](./entrypoints/offscreen/main.ts). Untuk menggantinya, buat adapter baru yang mengimplementasikan `OcrEngine`, bundel asetnya ke `public/ocr/`, lalu ganti inisialisasi di `entrypoints/offscreen/main.ts`.

---

## Dokumentasi Lainnya

| Dokumen | Deskripsi |
| --- | --- |
| [docs/SENSORIN_OVERVIEW.md](./docs/SENSORIN_OVERVIEW.md) | Ringkasan produk, landasan masalah, fitur, cara kerja, dan target pengguna. |
| [docs/RISK_CLASSIFICATION.md](./docs/RISK_CLASSIFICATION.md) | Matriks tingkat risiko (`high`/`medium`/`low`) mengacu UU PDP, NIST SP 800-122, PCI-DSS, dan OWASP. |
| [docs/SECURITY.md](./docs/SECURITY.md) | Threat model, arsitektur kriptografi Vault, dan audit checklist. |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Struktur folder, standar TypeScript strict, dan pola Ports & Adapters. |
| [DESIGN.md](./DESIGN.md) | Sistem desain UI Sensorin (*Cobalt* light theme & Shadow DOM). |
| [MASTER_PLAN.md](./MASTER_PLAN.md) | Master context, batasan MV3, dan tracker pengembangan. |
