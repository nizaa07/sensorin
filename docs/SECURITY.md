# Sensorin — Security Architecture & Hardening Guide

Karena **Sensorin** memproses data paling sensitif milik pengguna (NIK, No. KK, NPWP, kartu kredit, OTP, *seed phrase*, kredensial produksi, dan screenshot mentah), keamanan bukan fitur tambahan melainkan fondasi arsitektur di setiap fase.

---

## 1. Threat Model (Model Ancaman)

| Aktor / Vektor Ancaman | Risiko | Mitigasi Wajib di Sensorin |
| --- | --- | --- |
| **Kebocoran Jaringan / Telemetri** | Gambar atau teks rahasia terkirim ke server eksternal atau CDN font/WASM | 100% pemrosesan lokal; nol `fetch()` eksternal; semua WASM, `.traineddata.gz`, dan font dibundel di `public/`. |
| **Halaman Web Berbahaya (Hostile Page)** | Situs target membaca DOM modal Sensorin, memanipulasi tombol bypass, atau memblokir eksekusi WASM lewat CSP situs | OCR/WASM berjalan di **Offscreen Document**; UI injeksi terisolasi dalam **Shadow DOM** (`createShadowRootUi`); pesan divalidasi di Background dengan Zod. |
| **Akses Fisik / Inspeksi Disk Lokal** | Pihak lain membuka Chrome DevTools → Application → IndexedDB untuk melihat screenshot riwayat | **Zero-Knowledge Encrypted Vault**: semua gambar, temuan, dan URL dienkripsi *at-rest* dengan Hybrid RSA-OAEP + AES-GCM sebelum disimpan ke IndexedDB. |
| **Shoulder-Surfing saat Vault Terbuka** | Orang di sekitar melihat screenshot mentah atau lupa mengunci Dashboard | Gambar di Detail Drawer **ter-blur secara default** (butuh klik *"Tampilkan Gambar Asli"*); **Auto-Lock idle timer** (default 5 menit) + wipe memori saat tab ditutup. |
| **Kebocoran Memori & Log** | Plaintext NIK/API key/Base64 tersisa di `console.log`, state Vue, atau Object URL | Masking wajib (`maskedValue`) sebelum data keluar dari engine; zero-logging di production build; `URL.revokeObjectURL` dan pembersihan array reaktif saat lock/unmount. |
| **Payload Gambar Berbahaya / Bom Memori** | Gambar beresolusi raksasa (>15 MB / 10000×10000px) membuat Offscreen/IPC crash | Batas dimensi & ukuran file, downscale aman di Canvas (maks lebar `1600px`), timeout pemindaian per gambar, dan *graceful fallback*. |
| **Metadata EXIF Tertinggal pada Gambar Tersensor** | Gambar hasil *Sensor & Kirim* masih menyimpan GPS/kamera EXIF | Re-encoding gambar melalui Canvas (`canvas.toBlob`) secara alami menghapus seluruh metadata EXIF/IPTC/XMP. |

---

## 2. Chrome Manifest V3 Hardening

1. **Principle of Least Privilege (Minimal Permissions):**
   - Hanya meminta: `storage`, `unlimitedStorage`, `offscreen`, `notifications`, `activeTab`.
   - Tidak meminta `tabs`, `webRequest`, `cookies`, atau `clipboardRead` yang tidak diperlukan.
2. **Strict Content Security Policy (CSP):**
   ```json
   "content_security_policy": {
     "extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';"
   }
   ```
   - Melarang inline scripts, `eval()`, dan remote scripts. `'wasm-unsafe-eval'` semata-mata untuk eksekusi WebAssembly lokal (`tesseract.js` & `zxing-wasm`).
3. **Zero Remote Resources:**
   - Tesseract dikonfigurasi dengan `workerBlobURL: false`, `workerPath: chrome.runtime.getURL('ocr/worker.min.js')`, `corePath: chrome.runtime.getURL('ocr/tesseract-core-simd.wasm.js')`, dan `langPath: chrome.runtime.getURL('ocr/')`.
   - Font UI (`Familjen Grotesk`, `IBM Plex Sans`, `JetBrains Mono`) dibundel lokal via `@fontsource` / `public/fonts/`.
4. **IPC Boundary Validation (Zero Trust Antar-Konteks):**
   - Content Script dianggap berjalan di lingkungan semi-untrusted (berbagi halaman dengan skrip pihak ketiga).
   - Setiap pesan yang masuk ke Background Service Worker atau Offscreen Document **wajib** divalidasi dengan `zod.safeParse()` sebelum diproses.
   - Jangan pernah menaruh fungsi dekripsi Vault atau `privateKey` di Content Script maupun Background Service Worker. Dekripsi hanya terjadi di halaman **Options/Dashboard** (`chrome-extension://`) yang diisolasi dari halaman web.

---

## 3. Spesifikasi Kriptografi Zero-Knowledge Vault

Semua operasi kriptografi **wajib** menggunakan native **Web Crypto API** (`crypto.subtle` & `crypto.getRandomValues`) — dilarang memakai library kripto JS non-standar.

### 3.1 Inisialisasi Vault (`initializeVault(password)`)
1. Generate pasangan kunci asimetris **`RSA-OAEP`** (`modulusLength: 2048`, `publicExponent: new Uint8Array([1, 0, 1])`, `hash: 'SHA-256'`).
2. Ekspor `publicKey` sebagai JWK dan simpan di `chrome.storage.local` (`vault.publicKeyJwk`). Kunci publik ini digunakan Background/Offscreen untuk mengenkripsi riwayat baru **bahkan saat Vault terkunci**.
3. Generate `salt` acak **16 byte** dan `iv` acak **12 byte** menggunakan `crypto.getRandomValues`.
4. Turunkan *Key Encryption Key* (KEK) `AES-GCM 256-bit` dari `password` pengguna via **`PBKDF2`**:
   - Hash: `SHA-256`
   - Iterasi: **`600,000`** (sesuai rekomendasi OWASP PBKDF2-HMAC-SHA256)
5. Ekspor `privateKey` sebagai `pkcs8`, enkripsi dengan KEK (`AES-GCM`, `iv` 12-byte), dan simpan `{ encryptedPrivateKey, salt, iv, version: 1, kdfIterations: 600000 }` di `chrome.storage.local`.
6. **Invarian Mutlak:** Plaintext password dan plaintext `privateKey` **tidak pernah** ditulis ke `chrome.storage`, `localStorage`, `sessionStorage`, IndexedDB, maupun `console`.

### 3.2 Enkripsi Entri Riwayat Saat Terkunci (`encryptHistoryEntry`)
1. Generate kunci simetris epiferal **`AES-GCM 256-bit`** baru + `iv` acak **12 byte** untuk **setiap entri** (mencegah *IV reuse* fatal pada AES-GCM).
2. Serialisasi payload `{ rawImageDataUrl, findings, pageUrl, hostname, actionTaken, mode, detectedAt }` ke UTF-8 `Uint8Array`, lalu enkripsi dengan kunci AES epiferal.
3. Ekspor raw bytes kunci AES epiferal dan bungkus (*encrypt*) menggunakan `publicKey` (`RSA-OAEP`).
4. Simpan ke IndexedDB (`sensorin_vault.history`) **hanya** struktur:
   ```ts
   interface EncryptedHistoryRecord {
     id: string;            // UUID v4 (non-sensitif)
     createdAt: number;     // Unix epoch ms (untuk sorting & retention pruning)
     version: number;       // Schema/crypto version (mis. 1)
     encryptedKey: string;  // Base64 RSA-OAEP wrapped AES key
     iv: string;            // Base64 12-byte IV
     ciphertext: string;    // Base64 AES-GCM ciphertext + auth tag
   }
   ```
5. **Metadata Minimization:** Domain, URL, jenis temuan, dan gambar mentah **semuanya** berada di dalam `ciphertext`, bukan di field plaintext IndexedDB.

### 3.3 Pembukaan Vault, Ganti Password & Proteksi Memori
- **Unlock:** Turunkan KEK dari input password + `salt` tersimpan, lalu dekripsi `encryptedPrivateKey`. Bila autentikasi GCM gagal, lempar `InvalidCredentialsError` (tambahkan jeda UX ringan 300ms untuk memperlambat *brute-force* lokal).
- **Volatile Memory Only:** `CryptoKey` (`privateKey`) hanya disimpan dalam closure/modul memori di tab Options yang sedang aktif.
- **Auto-Lock & Tab Lifecycle:**
  - Idle timer (`vaultAutoLockMinutes`, default `5` menit) yang di-reset hanya pada interaksi pengguna di Dashboard.
  - Event `beforeunload`, `pagehide`, dan klik **"Kunci Sekarang"** langsung:
    1. Menghapus referensi `privateKey = null`.
    2. Mengosongkan array riwayat terdekripsi di state Vue (`decryptedEntries.value = []`).
    3. Memanggil `URL.revokeObjectURL()` pada seluruh preview gambar yang pernah dibuat.
- **Ganti Master Password:** Memverifikasi `oldPassword` untuk mendapatkan `privateKey` aktif, lalu men-generate `salt` & `iv` baru dan mengenkripsi ulang `privateKey` dengan KEK baru. Seluruh riwayat di IndexedDB tetap utuh dan dapat didekripsi karena pasangan kunci RSA tidak berubah.
- **Pre-Setup Rule:** Sebelum pengguna membuat Master Password, **dilarang** menyimpan screenshot mentah ke IndexedDB dalam bentuk apa pun. Hanya penghitung statistik agregat non-sensitif (mis. `totalBlocked`, `totalRedacted`) yang boleh disimpan.

---

## 4. Redaction & Data Masking Hygiene

1. **Redaction Safety Padding:** Saat menyensor area `BoundingBox` di Canvas (`src/engine/redact.ts`), perluas kotak sebesar `6–8px` di setiap sisi (di-clamp ke batas kanvas) untuk mencegah *edge bleeding* piksel teks akibat ketidaksempurnaan kotak OCR.
2. **Irreversible Redaction:** Gunakan blok solid gelap (`#0f172a` / token graphite) atau pikselasi destruktif intensitas tinggi — **jangan** gunakan Gaussian blur tipis yang masih rentan terhadap *deblurring/unblurring attacks*.
3. **Secret Masking:** Fungsi murni `maskSensitiveValue(value, category)` selalu menyisakan maksimal 2–4 karakter identifikasi non-kritis (contoh: `3273********0002`, `sk-proj-****9xA`, `****-****-****-4242`). Nilai asli **tidak pernah** dikirim ke toast, modal, notifikasi Chrome, atau log.

---

## 5. Pre-Release Security Audit Checklist (Phase 6)

- [ ] **Network Tab Audit:** Buka Chrome DevTools (Network) pada Popup, Options, dan Offscreen saat memindai gambar & membuka Vault — pastikan **0 request eksternal**.
- [ ] **Console Audit:** Pastikan tidak ada `console.log`/`console.debug` yang mencetak OCR raw text, `findings` plaintext, `Base64` gambar, atau `password` di production build (`import.meta.env.DEV` guard atau build strip).
- [ ] **IndexedDB Audit:** Inspeksi `sensorin_vault` di DevTools — verifikasi tidak ada NIK, API key, domain, atau `data:image/` yang terbaca.
- [ ] **Storage Audit:** Inspeksi `chrome.storage.local` — verifikasi tidak ada plaintext password atau plaintext `privateKey`.
- [ ] **Mode Strict Bypass Audit:** Verifikasi di mode `Strict` tidak ada tombol "Tetap Kirim" di DOM Shadow Root dan *re-dispatch* file asli mustahil dipicu bila ada temuan.
- [ ] **Memory Lock Audit:** Setelah klik "Kunci Sekarang" atau idle timeout, verifikasi state Vue kosong dan `privateKey` tidak lagi dapat diakses.
- [ ] **Manifest Audit:** Inspeksi `.output/chrome-mv3/manifest.json` — verifikasi CSP tepat, permissions minimal, dan tidak ada URL remote di `web_accessible_resources`.
