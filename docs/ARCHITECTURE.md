# Sensorin — Software Architecture & Engineering Standards

Dokumen ini menetapkan struktur kode, pola desain, dan standar rekayasa agar source code **Sensorin** tetap **readable** (mudah dibaca), **maintainable** (mudah dirawat & diuji), dan **scalable** (mudah ditambah rule deteksi baru atau mengganti engine OCR ke ONNX/PaddleOCR di masa depan).

---

## 1. Prinsip Arsitektur

1. **Ports & Adapters (Hexagonal Boundaries):**
   - Engine pemindaian (`src/engine/`) tidak boleh bergantung langsung pada Chrome Extension API (`chrome.*`). Semua fungsi deteksi, validasi, preprocessing, dan redaksi ditulis sebagai modul TypeScript murni yang dapat diuji langsung lewat `vitest` di Node/jsdom.
   - Antarmuka abstrak (`OcrEngine`, `QrScanner`, `VaultRepository`) memungkinkan penggantian implementasi (mis. `TesseractOcrEngine` → `OnnxPaddleOcrEngine`) cukup dengan mengganti satu file adapter tanpa menyentuh Offscreen handler, Background, atau UI.
2. **Single Source of Truth dengan Zod:**
   - Seluruh kontrak data dan pesan IPC didefinisikan sebagai schema `zod` di `src/shared/types.ts` dan `src/shared/messaging.ts`. Tipe TypeScript di-infer lewat `z.infer<typeof Schema>` sehingga tidak ada duplikasi definisi antara compile-time type dan runtime validator.
3. **Rule Registry Pattern (Scalable Detection):**
   - Setiap detektor (NIK, KK, NPWP, MRZ, Luhn Card, OTP, BIP-39, Dev Credentials, QR Threats) mengimplementasikan kontrak `DetectionRule` yang seragam dan didaftarkan di `src/engine/rules/registry.ts`. Menambah aturan baru (mis. nomor BPJS atau pola kustom perusahaan) cukup dengan menambah 1 file rule + 1 file unit test.
4. **Separation of Concerns pada UI Vue 3:**
   - Komponen `.vue` fokus pada tampilan dan interaksi; logika bisnis, komunikasi storage/messaging, dan manajemen lifecycle Vault dipisahkan ke Vue Composables (`src/composables/`).
5. **Typed Error Hierarchy:**
   - Gunakan class error eksplisit (`src/shared/errors.ts`) agar UI selalu menampilkan pesan Bahasa Indonesia yang akurat dan tidak pernah menelan error secara diam-diam.

---

## 2. Struktur Folder Proyek (Target)

```text
Sensorin/
├── DESIGN.md                         # Sistem desain Hallmark v2.0.0 (Cobalt)
├── MASTER_PLAN.md                    # Master context & tracker phase 1-6
├── README.md                         # Dokumentasi proyek & setup lokal
├── wxt.config.ts                     # Konfigurasi WXT, Manifest V3, WASM CSP
├── tsconfig.json                     # Strict TypeScript config
├── tailwind.config.ts                # Extend theme merujuk CSS variables tokens.css
├── vitest.config.ts                  # Konfigurasi unit test Vitest
├── public/
│   ├── icons/                        # Ikon ekstensi (16, 32, 48, 128px)
│   ├── fonts/                        # Self-hosted .woff2 (jika tidak via @fontsource)
│   └── ocr/                          # Aset lokal: worker.min.js, tesseract-core-simd.wasm.js, eng & ind .traineddata.gz
├── entrypoints/
│   ├── background.ts                 # Service Worker: offscreen lifecycle, IPC router, vault write trigger, stats
│   ├── offscreen/
│   │   ├── index.html                # Unlisted MV3 Offscreen Document
│   │   └── main.ts                   # Orkestrasi preprocess -> OCR + QR -> RuleEngine -> ScanResult
│   ├── content/
│   │   ├── index.ts                  # Bootstrap content script & WXT createShadowRootUi
│   │   ├── interceptor.ts            # Capture-phase paste/drop/file-input listener + Bypass Guard
│   │   ├── redispatch.ts             # DataTransfer re-dispatch helper untuk SPA/editor kompleks
│   │   └── ui/                       # Shadow DOM Vue 3 components (Hallmark Cobalt)
│   │       ├── OverlayRoot.vue
│   │       ├── ScanningToast.vue
│   │       ├── LowAlertToast.vue
│   │       ├── ConfirmModal.vue
│   │       ├── StrictBlockModal.vue
│   │       └── BboxPreview.vue       # Komponen reusable preview gambar + bounding boxes
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.ts
│   │   └── App.vue                   # Quick controller (ON/OFF, 3-Mode, Whitelist, Stats)
│   └── options/
│       ├── index.html
│       ├── main.ts
│       ├── App.vue                   # Dashboard shell (rail nav + active view)
│       └── views/
│           ├── DetectionSettingsView.vue
│           ├── HistoryVaultView.vue
│           ├── VaultSecurityView.vue
│           └── components/           # Sub-komponen terfokus (VaultSetupForm, VaultLockScreen, HistoryTable, DetailDrawer)
├── src/
│   ├── styles/
│   │   ├── tokens.css                # Hallmark stamp + :root OKLCH tokens
│   │   ├── base.css                  # Floor resets, focus-visible, reduced-motion, .key, .cut, .graphite
│   │   └── fonts.css                 # Local @font-face / @fontsource imports
│   ├── shared/
│   │   ├── types.ts                  # Core types & Zod schemas
│   │   ├── messaging.ts              # Typed Port/Message protocol & payload chunking
│   │   ├── storage.ts                # wxt/storage typed items (settings, stats, vault metadata)
│   │   ├── errors.ts                 # SensorinError subclasses
│   │   ├── logger.ts                 # Dev-only safe logger (redacts secrets, no-op in prod)
│   │   └── mask.ts                   # Secret masking utilities
│   ├── engine/
│   │   ├── pipeline.ts               # ScanPipeline: mengoordinasi preprocess + OCR + QR + Rules
│   │   ├── preprocess.ts             # Canvas downscale (<=1600px), scale factor, grayscale/contrast
│   │   ├── redact.ts                 # Canvas redaction bars + padding 6-8px -> File export
│   │   ├── ocr/
│   │   │   ├── types.ts              # OcrEngine interface & OcrResult
│   │   │   └── tesseract-adapter.ts  # TesseractOcrEngine (singleton + idle auto-terminate)
│   │   ├── qr/
│   │   │   ├── types.ts              # QrScanner interface & QrDetection
│   │   │   └── zxing-adapter.ts      # ZxingQrScanner (+ jsQR fallback opsional)
│   │   └── rules/
│   │       ├── types.ts              # DetectionRule interface & RuleContext
│   │       ├── registry.ts           # Orkestrasi eksekusi rules berdasarkan enabledCategories
│   │       ├── bbox-mapper.ts        # Pemetaan teks/offset temuan ke OCR word BoundingBox
│   │       ├── validators/           # Fungsi validasi murni (luhn.ts, entropy.ts, nik-date.ts, mrz-check.ts, bip39-wordlist.ts)
│   │       ├── id-pii.rule.ts        # NIK, No. KK, NPWP, Passport MRZ
│   │       ├── financial.rule.ts     # Credit Card, OTP/PIN, BIP-39 Seed Phrase
│   │       ├── credential.rule.ts    # API keys, JWT, Private Keys, DB URI, .env secrets
│   │       └── qr-threat.rule.ts     # otpauth://, login QR, boarding pass
│   ├── vault/
│   │   ├── types.ts                  # EncryptedHistoryRecord, DecryptedHistoryPayload, VaultMetadata
│   │   ├── crypto.ts                 # Web Crypto API (RSA-OAEP + AES-GCM + PBKDF2)
│   │   ├── db.ts                     # IndexedDB repository (idb) + retention pruning
│   │   └── session.ts                # Volatile privateKey holder + auto-lock countdown timer
│   └── composables/
│       ├── useSettings.ts            # Reactive settings sinkron lintas Popup/Options/Content
│       ├── useVault.ts               # State & aksi Vault (setup, unlock, lock, decrypt, delete, change password)
│       └── useCurrentTab.ts          # Deteksi hostname tab aktif untuk 1-click whitelist
└── tests/
    ├── rules/                        # Unit test NIK, KK, NPWP, MRZ, Luhn, Entropy, BIP-39, Credentials, QR
    ├── engine/                       # Unit test bbox-mapper, mask, pipeline
    └── vault/                        # Unit test Web Crypto round-trip & wrong-password failure
```

---

## 3. Standar Kode Readable, Maintainable & Scalable

### 3.1 TypeScript Strict Discipline
- Aktifkan di `tsconfig.json`:
  - `"strict": true`
  - `"noUncheckedIndexedAccess": true`
  - `"noImplicitOverride": true`
  - `"exactOptionalPropertyTypes": true` (atau gunakan tipe eksplisit tanpa ambigu)
- **Larangan `any`:** Gunakan `unknown` lalu persempit dengan `zod` atau type guard.
- **Immutability:** Gunakan `readonly` pada properti hasil deteksi (`ScanResult`, `DetectionFinding`, `BoundingBox`) untuk mencegah mutasi tidak sengaja antar-pipeline.

### 3.2 Modularitas & Ukuran Fungsi
- Satu file rule maksimal ~200–250 baris; bila validator rumit (seperti validasi NIK atau BIP-39 wordlist), pisahkan ke `src/engine/rules/validators/`.
- Komponen Vue fokus pada satu tanggung jawab; gunakan `defineProps<{ ... }>()` dan `defineEmits<{ ... }>()` bertipe ketat.
- Hindari *magic numbers*: ekstrak konstanta bernama jelas (`MAX_SCAN_IMAGE_WIDTH = 1600`, `PBKDF2_ITERATIONS = 600_000`, `REDACT_PADDING_PX = 7`, `OCR_IDLE_TIMEOUT_MS = 90_000`).

### 3.3 Pola Ekstensi Masa Depan (Scalability)
- **Swap OCR Engine (`OcrEngine`):**
  ```ts
  export interface OcrWord {
    readonly text: string;
    readonly confidence: number;
    readonly bbox: BoundingBox;
  }

  export interface OcrResult {
    readonly fullText: string;
    readonly words: readonly OcrWord[];
  }

  export interface OcrEngine {
    readonly name: string;
    init(): Promise<void>;
    recognize(imageSource: ImageBitmap | HTMLCanvasElement | string): Promise<OcrResult>;
    terminate(): Promise<void>;
  }
  ```
  Dengan kontrak ini, mengganti `TesseractOcrEngine` ke `OnnxPaddleOcrEngine` di masa depan hanya membutuhkan implementasi baru dari `OcrEngine` dan satu baris registrasi di `entrypoints/offscreen/main.ts`.
- **Custom Rules (Future Phase):** `DetectionCategory` sudah menyertakan `'custom'` dan `RuleRegistry` menerima daftar rule dinamis sehingga dukungan regex kustom dari pengguna dapat ditambahkan tanpa merombak pipeline.

### 3.4 Komunikasi & Serialisasi Payload Besar
- Gunakan **long-lived Port** (`chrome.runtime.connect`) dengan envelope bertipe (`requestId`, `type`, `payload`) untuk operasi `SCAN_IMAGE` karena gambar Base64 berpotensi besar dan pemindaian OCR bisa memakan waktu 0.5–3 detik.
- Tetapkan timeout per permintaan (mis. `15_000ms`) agar Content Script tidak pernah tergantung selamanya bila Offscreen Document crash atau dihentikan browser.

---

## 4. Strategi Pengujian & Quality Gate

| Level | Tool | Cakupan |
| --- | --- | --- |
| **Static Typecheck** | `npx tsc --noEmit` | 100% file TS & Vue (`vue-tsc --noEmit`) |
| **Unit Tests** | `vitest` | Seluruh validator PII/Finansial/Kredensial/QR, masking, bbox-mapper, dan Web Crypto round-trip |
| **UI Quality Gate** | Hallmark `sloplint` | Popup (`--scope app`), Options (`--scope app`), Shadow DOM overlays (`--scope component`) |
| **Build Verification** | `npm run build` | Bundle MV3 bersih di `.output/chrome-mv3` tanpa warning CSP/asset |
| **Manual E2E QA** | Chrome Unpacked | Halaman uji lokal + web app nyata (GitHub/Discord/WhatsApp Web/ChatGPT) |
