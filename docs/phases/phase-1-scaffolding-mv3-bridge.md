# Phase 1: Scaffolding, MV3 Configuration & Communication Bridge

**Goal:** Menginisialisasi workspace **Sensorin** menggunakan WXT + Vue 3 + Tailwind CSS + TypeScript (strict mode) serta membangun jalur komunikasi bertipe yang bekerja penuh: `Content Script ↔ Background Service Worker ↔ Offscreen Document`.

---

## Prasyarat
- Node.js >= 20 & npm/pnpm tersedia.
- Baca [DESIGN.md](../../DESIGN.md), [docs/SECURITY.md](../SECURITY.md), dan [docs/ARCHITECTURE.md](../ARCHITECTURE.md).

---

## Rincian Tugas

### 1.1 Inisialisasi Proyek WXT + Vue 3 + Tailwind + TypeScript
- Inisialisasi proyek WXT bernama `sensorin` dengan template Vue 3 + TypeScript strict (`strict: true`, `noUncheckedIndexedAccess: true`).
- Konfigurasi Tailwind CSS yang terhubung dengan CSS custom properties dari `src/styles/tokens.css` (persiapan sistem Hallmark Cobalt dari `DESIGN.md`).
- Instalasi dependensi inti:
  - Runtime: `zod`, `idb`, `@webext-core/messaging` (atau bangun typed long-lived Port wrapper di `src/shared/messaging.ts` yang mendukung payload Base64 besar dengan `requestId` & timeout).
  - Dev/Test: `vitest`, `vue-tsc`, `@types/chrome`.
- Siapkan script `package.json`:
  - `typecheck`: `vue-tsc --noEmit`
  - `test`: `vitest run`
  - `build`: `wxt build`

### 1.2 Konfigurasi Manifest V3 (`wxt.config.ts`)
- `name`: `Sensorin`
- `description`: `Deteksi & sensor otomatis NIK, KK, kredensial, dan data sensitif pada screenshot secara lokal di browser.`
- `permissions`: `['storage', 'unlimitedStorage', 'offscreen', 'notifications', 'activeTab']`
- `content_security_policy`:
  ```ts
  extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';"
  ```
- `web_accessible_resources`: hanya aset lokal yang dibutuhkan jika ada (tanpa wildcard berlebih dan nol URL eksternal).

### 1.3 Core Types, Zod Schemas & Error Hierarchy
- Buat `src/shared/types.ts` berisi schema Zod dan tipe hasil inferensi:
  - `EnforcementModeSchema`: `'strict' | 'middle' | 'low'`
  - `DetectionCategorySchema`: `'id_pii' | 'financial' | 'credential' | 'qr_code' | 'custom'`
  - `BoundingBoxSchema`: `{ x0: number; y0: number; x1: number; y1: number }`
  - `DetectionFindingSchema`: `{ id, ruleId, category, label, severity: 'high' | 'medium' | 'low', maskedValue, confidence, bbox?: BoundingBox }`
  - `ScanResultSchema`: `{ hasSensitiveData, findings: DetectionFinding[], scanDurationMs, imageDimensions: { width: number; height: number } }`
  - `ExtensionSettingsSchema`: `{ enabled, mode, strictAllowAutoBlur, enabledCategories, whitelistedDomains, historyRetentionLimit, vaultAutoLockMinutes }` + `DEFAULT_SETTINGS`.
- Buat `src/shared/errors.ts` (hierarki `SensorinError`) dan `src/shared/logger.ts` (dev-only logger yang otomatis *no-op* di production build).
- Buat `src/shared/storage.ts` menggunakan `wxt/storage` dengan fallback default tervalidasi.

### 1.4 Unlisted Offscreen Document Entrypoint
- Buat `entrypoints/offscreen/index.html` dan `entrypoints/offscreen/main.ts`.
- Daftarkan listener pesan/port bertipe yang memvalidasi setiap payload masuk menggunakan Zod sebelum memprosesnya.

### 1.5 Idempotent Offscreen Lifecycle di Background
- Di `entrypoints/background.ts`, implementasikan `ensureOffscreenDocument()` yang idempoten & tahan *race condition* (gunakan singleton promise lock saat sedang membuat dokumen):
  - Cek keberadaan Offscreen via `chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })`.
  - Jika belum ada, buat via `chrome.offscreen.createDocument({ url, reasons: ['DOM_PARSER', 'BLOBS'], justification })`.

### 1.6 Round-Trip Verification (`PING_SCAN`)
- Buat placeholder `entrypoints/content/index.ts` yang mengirim pesan uji `PING_SCAN` → Background → Offscreen Document → kembali ke Content Script dengan timestamp & status sehat.

---

## Deliverables
- `wxt.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `vitest.config.ts`
- `src/shared/types.ts`, `src/shared/messaging.ts`, `src/shared/storage.ts`, `src/shared/errors.ts`, `src/shared/logger.ts`
- `src/styles/tokens.css`, `src/styles/base.css` (dengan Hallmark stamp)
- `entrypoints/background.ts`
- `entrypoints/offscreen/index.html`, `entrypoints/offscreen/main.ts`
- `entrypoints/content/index.ts`

---

## Verification Gate
1. `npm run typecheck` (`vue-tsc --noEmit`) lulus dengan 0 error.
2. `npm run build` menghasilkan `.output/chrome-mv3` tanpa error/warning.
3. Muat `.output/chrome-mv3` di `chrome://extensions`: tampil sebagai **Sensorin** dengan 0 error manifest dan CSP sesuai.
4. Memicu `PING_SCAN` dari halaman web mencatat respons round-trip sukses dari Offscreen Document.
