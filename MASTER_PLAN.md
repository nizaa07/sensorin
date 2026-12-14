# Sensorin — Master Plan & Task Tracker

Dokumen ini menjadi sumber kebenaran (*single source of truth*) untuk seluruh siklus pengembangan ekstensi Chrome MV3 **Sensorin**.

---

## 1. Batasan Non-Negosiasi Chrome MV3

Semua kode pada setiap fase **wajib** mematuhi 7 aturan berikut tanpa pengecualian:

1. **100% Local Processing:** Nol panggilan jaringan eksternal untuk pemindaian, OCR, QR decoding, redaksi, maupun penyimpanan. Gambar dan teks hasil ekstraksi tidak pernah meninggalkan perangkat pengguna.
2. **No Remote Scripts / CDN:** Semua file WASM, Tesseract worker, model bahasa (`.traineddata.gz`), dan font UI dibundel secara lokal di `public/` dan dimuat melalui `chrome.runtime.getURL(...)` dengan `workerBlobURL: false`.
3. **WASM CSP:** `content_security_policy.extension_pages` disetel ketat ke `"script-src 'self' 'wasm-unsafe-eval'; object-src 'self';"`.
4. **Offscreen Execution:** OCR dan WASM tidak boleh dijalankan di Content Script (terblokir CSP situs) atau Service Worker (tidak ada DOM/Canvas). Seluruh komputasi berat diarahkan ke **MV3 Offscreen Document**.
5. **Serialization Safety:** Jangan mengirim `Blob`/`File`/`ArrayBuffer` mentah via `chrome.runtime.sendMessage`. Downscale gambar di Canvas (lebar maks `1600px`) dan kirim sebagai Base64 Data URL atau payload terpecah melalui *long-lived Port*.
6. **Shadow DOM Isolation:** Seluruh toast, alert, dan modal konfirmasi yang disuntikkan ke halaman web wajib di-mount di dalam Shadow DOM menggunakan WXT `createShadowRootUi`.
7. **Zero-Knowledge History Vault:** Riwayat screenshot mentah wajib dienkripsi *at-rest* di IndexedDB menggunakan Web Crypto API (Hybrid `RSA-OAEP` + `AES-GCM` + `PBKDF2`) sehingga pencatatan tetap bekerja saat vault terkunci dan hanya dapat didekripsi dengan Master Password/PIN pengguna.

---

## 2. Roadmap & Master Task List

### Phase 1: Scaffolding, MV3 Configuration & Communication Bridge
> Detail lengkap: [docs/phases/phase-1-scaffolding-mv3-bridge.md](./docs/phases/phase-1-scaffolding-mv3-bridge.md)

- [x] Inisialisasi proyek WXT (`sensorin`) + Vue 3 + TypeScript strict + Tailwind CSS.
- [x] Instalasi dependensi inti: `zod`, `idb`, `@webext-core/messaging`.
- [x] Konfigurasi `wxt.config.ts` (nama `Sensorin`, deskripsi Bahasa Indonesia, minimal permissions, WASM CSP, `web_accessible_resources`).
- [x] Definisi core types & Zod schemas di `src/shared/types.ts` (`EnforcementMode`, `DetectionCategory`, `BoundingBox`, `DetectionFinding`, `ScanResult`, `ExtensionSettings`).
- [x] Setup entrypoint Offscreen Document (`entrypoints/offscreen/index.html` & `main.ts`).
- [x] Implementasi helper idempoten `ensureOffscreenDocument()` di `entrypoints/background.ts`.
- [x] Uji round-trip `PING_SCAN` (Content Script ↔ Background ↔ Offscreen).
- [x] **Gate:** `tsc --noEmit` (`vue-tsc --noEmit`) + `npm run build` lulus dengan 0 error/warning; `.output/chrome-mv3/manifest.json` terverifikasi.

### Phase 2: Local Scanning Engine (Offscreen OCR + QR + Validation Rules)
> Detail lengkap: [docs/phases/phase-2-local-scanning-engine.md](./docs/phases/phase-2-local-scanning-engine.md)

- [x] Instalasi `tesseract.js` & `zxing-wasm` serta bundel lokal aset WASM/worker/`eng.traineddata.gz`/`ind.traineddata.gz` di `public/ocr/` dan `public/qr/`.
- [x] Implementasi image preprocessor (`src/engine/preprocess.ts`): downscale maks `1600px`, simpan *scale factor*, opsi grayscale/contrast boost untuk OCR.
- [x] Implementasi abstraksi `OcrEngine` + adapter `TesseractOcrEngine` (singleton worker + idle auto-terminate + `workerBlobURL: false`).
- [x] Implementasi `QrScanner` (`zxing-wasm`) untuk QR, PDF417, dan Aztec lengkap dengan *corner bounding boxes*.
- [x] Implementasi modular rule engine (`src/engine/rules/`):
  - [x] Indonesian PII: NIK (kode wilayah + DDMMYY pria/wanita + konteks), No. KK, NPWP (15/16 digit), Passport MRZ (check-digit ICAO).
  - [x] Financial: Credit/Debit Card (Luhn), OTP/PIN kontekstual, Crypto Seed Phrase (BIP-39 12/24 kata).
  - [x] Developer Credentials: Prefixed API keys (AWS, OpenAI, GitHub, Google, Stripe, Telegram, Midtrans, Xendit), JWT, Private Keys, DB URIs, `.env` secrets + *Shannon entropy*.
  - [x] QR Threats: `otpauth://`, `otpauth-migration://`, login QR WhatsApp/Discord/Telegram, boarding pass (`M1...`).
- [x] Pemetaan token hasil deteksi ke `BoundingBox` skala asli + pembuatan `maskedValue` aman.
- [x] Unit tests (`vitest`) untuk seluruh validator dan pengujian *false positive*.
- [x] **Gate:** Semua unit test `vitest` (15/15) lulus, `vue-tsc` 0 error, `wxt build` menyalin seluruh aset lokal ke `.output/chrome-mv3/`.

### Phase 3: Content Script Interception, Enforcement Modes & Shadow DOM Overlay
> Detail lengkap: [docs/phases/phase-3-interception-enforcement-overlay.md](./docs/phases/phase-3-interception-enforcement-overlay.md)

- [x] Implementasi capture-phase interceptor (`entrypoints/content/interceptor.ts`) untuk `paste`, `drop`, dan `input[type="file"]` `change`.
- [x] Implementasi pengecekan status aktif, domain whitelist, dan **Bypass Guard** (`WeakSet<Event>` / `WeakSet<HTMLInputElement>`) untuk mencegah *infinite loop* saat *re-dispatch*.
- [x] Implementasi alur 3 mode penegakan:
  - [x] `low`: Non-blocking clone + scan latar belakang + toast peringatan + logging.
  - [x] `middle`: Block sementara + toast pemindaian + modal konfirmasi (`Batalkan`, `Sensor & Kirim`, `Tetap Kirim`).
  - [x] `strict`: Hard block + modal blokir (`Batalkan`, serta `Sensor & Kirim` hanya jika `strictAllowAutoBlur === true`; tanpa tombol bypass mentah).
- [x] Implementasi Canvas Auto-Redaction (`src/engine/redact.ts`) dengan padding `7px` dan ekspor `File` baru (`sensorin_redacted_<name>`).
- [x] Implementasi Shadow DOM Vue 3 UI (`createShadowRootUi`, `name: 'sensorin-overlay'`) mengikuti sistem desain **Hallmark Cobalt** (`DESIGN.md`): `ScanningToast.vue`, `LowAlertToast.vue`, `ConfirmModal.vue`, `StrictBlockModal.vue`.
- [x] **Gate:** `sloplint --scope component` bersih (`0 FAIL, 0 REFLEX, 0 WARN`), `vue-tsc` 0 error, `vitest` 15/15 lulus, `wxt build` bersih.

### Phase 4: Zero-Knowledge Encrypted History Vault (Web Crypto + IndexedDB)
> Detail lengkap: [docs/phases/phase-4-zero-knowledge-vault.md](./docs/phases/phase-4-zero-knowledge-vault.md)

- [x] Implementasi modul kriptografi native Web Crypto (`src/vault/crypto.ts`):
  - [x] `initializeVault(password)`: RSA-OAEP 2048-bit (SHA-256) + PBKDF2 (600.000 iterasi) + AES-GCM key wrapping untuk `privateKey`.
  - [x] `encryptHistoryEntry(publicKeyJwk, payload)`: Ephemeral AES-GCM 256-bit key + RSA-OAEP key wrap (tulis aman saat vault terkunci).
  - [x] `unlockVault(password)` & `decryptHistoryEntry(privateKey, record)` dengan `InvalidCredentialsError`.
  - [x] `changeMasterPassword(oldPassword, newPassword)`: Re-wrap `privateKey` tanpa kehilangan riwayat.
- [x] Implementasi volatile memory session (`src/vault/session.ts`) dengan auto-lock idle timer.
- [x] Implementasi repository IndexedDB (`src/vault/db.ts` menggunakan `idb`) untuk database `sensorin_vault`, object store `history`, index `by-createdAt`, `enforceRetentionLimit()`, dan `resetVault()`.
- [x] Integrasi lifecycle vault dengan Background Service Worker (auto-save terenkripsi saat terinisialisasi; nol penyimpanan gambar mentah unencrypted sebelum setup selesai).
- [x] **Gate:** `vue-tsc` 0 error, `vitest` 18/18 test lulus (termasuk round-trip & ganti password), `wxt build` bersih.

### Phase 5: Popup Controller & Full Settings / Encrypted Vault Dashboard
> Detail lengkap: [docs/phases/phase-5-popup-dashboard-ui.md](./docs/phases/phase-5-popup-dashboard-ui.md)

- [x] Implementasi Vue composables (`src/composables/useSettings.ts`, `useCurrentTab.ts`, `useVault.ts`) dan self-hosted fonts (`src/styles/fonts.css`).
- [x] Implementasi Popup (`entrypoints/popup/`) mengikuti `DESIGN.md` (Hallmark Cobalt):
  - [x] Header Sensorin + Master ON/OFF toggle.
  - [x] 3-Way Enforcement Mode Switcher (`Strict` / `Middle` / `Low`) dengan deskripsi Bahasa Indonesia singkat.
  - [x] Indikator domain aktif + 1-click toggle **"Whitelist Situs Ini"**.
  - [x] Ringkasan angka deteksi (tabular numerals) + tombol **"Buka Dashboard & History Vault"**.
- [x] Implementasi Options / Dashboard Page (`entrypoints/options/`):
  - [x] **Tab 1 — Pengaturan Mode & Deteksi (`DetectionSettingsView.vue`):** Mode switcher, sub-opsi Strict `strictAllowAutoBlur`, toggle per kategori deteksi, pengelola Whitelisted Domains.
  - [x] **Tab 2 — History Vault (`HistoryVaultView.vue`):** State A (Setup Master Password/PIN), State B (Locked + Reset Vault), State C (Unlocked dengan countdown auto-lock, Kunci Sekarang, filter mode/aksi/tanggal, tabel riwayat, Detail Drawer dengan blur default + toggle "Tampilkan Gambar Asli" + toggle overlay bounding box).
  - [x] **Tab 3 — Keamanan Vault (`VaultSecurityView.vue`):** Ganti Master Password, konfigurasi Auto-Lock timeout (1/5/15/30 menit), dan Max History Retention (20/50/100 item).
- [x] **Gate:** `sloplint --scope app` (`0 FAIL, 0 REFLEX`), `vue-tsc` 0 error, `vitest` 18/18 test lulus, `wxt build` bersih dengan self-hosted fonts.

### Phase 6: Hardening, Edge Cases & Production Verification
> Detail lengkap: [docs/phases/phase-6-hardening-qa-release.md](./docs/phases/phase-6-hardening-qa-release.md)

- [x] Audit & penyempurnaan kompatibilitas SPA/editor kompleks (`focusHost` + `beforeinput` + `createImageBitmap` bebas blokir CSP `img-src`) dan *multi-file batch upload*.
- [x] Perbaikan `ISSUE-001` (potongan KTP timeout): `PSM.SPARSE_TEXT` di Tesseract dan batas waktu `1.500ms` pada `zxing-wasm`.
- [x] Audit performa & kebersihan memori: `URL.revokeObjectURL`, `bitmap.close()`, idle termination Tesseract worker (`90s`), downscaling aman `<=1280px` sebelum serialisasi.
- [x] Security audit menyeluruh: nol `console.log` rahasia/Base64 di produksi (`logger.ts` dev-only), minimal permissions & nol aset/URL eksternal, pembersihan state Vue & `privateKey` saat Vault dikunci/ditutup.
- [x] Penulisan dokumentasi produksi ([README.md](./README.md) + panduan migrasi `OcrEngine` ke ONNX/PaddleOCR).
- [x] **Gate:** `vue-tsc --noEmit` (0 error), `vitest run` (18/18 lulus), `wxt build` (0 error/warning), dan Hallmark `sloplint` (`0 FAIL, 0 REFLEX`).

---

## 3. Matriks Kualitas Lintas Fase

| Pilar | Standar Wajib | Dokumen Rujukan |
| --- | --- | --- |
| **Security** | Zero-network, Zero-knowledge vault, CSP ketat, sanitasi memori, non-logging secrets | [docs/SECURITY.md](./docs/SECURITY.md) |
| **Risk Standards** | Klasifikasi `high`/`medium`/`low` berbasis UU PDP, NIST SP 800-122, PCI-DSS, OWASP | [docs/RISK_CLASSIFICATION.md](./docs/RISK_CLASSIFICATION.md) |
| **Maintainability & Scalability** | Hexagonal/Ports & Adapters, fungsi murni, strict TS, Zod boundary validation, modular rules | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) |
| **UI & Craft** | Hallmark v2.0.0 Floor (16 aturan non-waivable), Tema Cobalt, App Screen density, 4 states | [DESIGN.md](./DESIGN.md) |
