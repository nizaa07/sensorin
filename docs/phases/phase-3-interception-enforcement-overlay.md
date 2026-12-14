# Phase 3: Content Script Interception, Enforcement Modes & Shadow DOM Overlay

**Goal:** Mencegat seluruh input gambar pada halaman web non-whitelist, menegakkan mode `Strict`, `Middle`, dan `Low` secara deterministik tanpa *infinite loop*, serta menyajikan UI Shadow DOM **Sensorin** (mengikuti sistem desain Hallmark Cobalt) dengan fitur 1-klik **Sensor & Kirim**.

---

## Prasyarat
- Phase 2 lulus Verification Gate.
- Patuhi spesifikasi komponen Shadow DOM di [DESIGN.md](../../DESIGN.md) (Hallmark Cobalt, Floor rules, 8 states, no emojis as icons, no card-inside-card, instant `:focus-visible`, `prefers-reduced-motion`).

---

## Rincian Tugas

### 3.1 Input Interception & Bypass Guard (`entrypoints/content/interceptor.ts`)
- Pasang capture-phase listener (`addEventListener(..., true)`) pada `document` untuk:
  - `paste` (`clipboardData.items` / `clipboardData.files` dengan tipe `image/*`).
  - `drop` (`dataTransfer.files` dengan tipe `image/*`).
  - `change` pada `input[type="file"]` yang mengandung `image/*`.
- **Fast-Path Skip:** Langsung keluar bila `settings.enabled === false` atau `window.location.hostname` terdaftar di `settings.whitelistedDomains` (termasuk sinkronisasi reaktif via `wxt/storage.watch` tanpa perlu reload halaman).
- **Bypass Guard:** Gunakan `WeakSet<Event>` (dan penanda elemen singkat untuk `input.files`) agar event yang di-*re-dispatch* secara programatik oleh Sensorin **tidak pernah** dicegat ulang dalam *infinite loop*.

### 3.2 Re-Dispatch Helper (`entrypoints/content/redispatch.ts`)
- Implementasikan helper pengiriman ulang `File` (asli maupun hasil redaksi) melalui `DataTransfer`:
  - Untuk `paste`: buat `ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })`.
  - Untuk `drop`: buat `DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true })`.
  - Untuk `input[type="file"]`: tetapkan `input.files = dt.files` lalu dispatch `Event('change', { bubbles: true })` dan `Event('input', { bubbles: true })`.

### 3.3 Mode-Specific Enforcement Flows
1. **Mode `low` (Pasif):**
   - **Jangan** panggil `preventDefault()`. Biarkan unggahan berjalan normal.
   - Kloning `File` di latar belakang → downscale/serialisasi → kirim ke Offscreen via Background.
   - Jika ditemukan data sensitif: tampilkan `LowAlertToast.vue` (dapat ditutup), kirim notifikasi Chrome opsional, dan picu pencatatan terenkripsi ke Vault (`actionTaken: 'notified'`).
2. **Mode `middle` (Konfirmasi):**
   - Panggil `preventDefault()` + `stopImmediatePropagation()`.
   - Tampilkan `ScanningToast.vue` (*"Sensorin memindai gambar secara lokal..."*).
   - Jika bersih → re-dispatch `File` asli ke target semula.
   - Jika sensitif → tampilkan `ConfirmModal.vue` dengan pratinjau gambar + overlay `BoundingBox` dan daftar temuan (`label`, `maskedValue`, `severity`), menawarkan 3 aksi:
     1. **Sensor & Kirim** (utama — `.key--primary`): jalankan redaksi Canvas, buat `File` baru, re-dispatch, catat sebagai `redacted`.
     2. **Batalkan** (`.key`): batalkan unggahan, catat sebagai `blocked`.
     3. **Tetap Kirim** (tautan/aksi sekunder): re-dispatch `File` asli, catat sebagai `bypassed`.
3. **Mode `strict` (Blokir Keras):**
   - Panggil `preventDefault()` + `stopImmediatePropagation()`. Pindai terlebih dahulu.
   - Jika bersih → re-dispatch `File` asli.
   - Jika sensitif → blokir unggahan dan tampilkan `StrictBlockModal.vue`.
   - **Invarian Keamanan:** Jangan pernah me-render tombol bypass *"Tetap Kirim"* di mode Strict. Hanya izinkan **Batalkan** (catat `blocked`), dan **Sensor & Kirim** (catat `redacted`) **hanya jika** `settings.strictAllowAutoBlur === true`.

### 3.4 Canvas Auto-Redaction Utility (`src/engine/redact.ts`)
- Render gambar asli pada Canvas (sekaligus menghapus metadata EXIF/IPTC secara otomatis).
- Perluas setiap `BoundingBox` sebesar `6–8px` (di-clamp ke dimensi gambar).
- Tutup setiap area dengan blok solid gelap (`#0f172a` / token graphite) atau pikselasi destruktif + label penanda kecil yang rapi.
- Ekspor sebagai `File` baru (`sensorin_redacted_<originalName>`) dengan MIME type `image/png` atau `image/jpeg`.

### 3.5 Shadow DOM Vue 3 UI (`entrypoints/content/ui/`)
- Mount aplikasi Vue 3 terisolasi via WXT `createShadowRootUi` (`name: 'sensorin-overlay'`, `z-index: 2147483647`).
- Bangun komponen mengikuti **DESIGN.md (Hallmark Cobalt)**:
  - `OverlayRoot.vue`
  - `ScanningToast.vue`
  - `LowAlertToast.vue`
  - `BboxPreview.vue` (permukaan `.graphite`, overlay kotak presisi)
  - `ConfirmModal.vue`
  - `StrictBlockModal.vue`
- Pastikan dukungan keyboard penuh (`Escape` untuk Batalkan, fokus terperangkap di modal, `:focus-visible` instan).

---

## Deliverables
- `entrypoints/content/index.ts`, `entrypoints/content/interceptor.ts`, `entrypoints/content/redispatch.ts`
- `src/engine/redact.ts`
- `entrypoints/content/ui/*`

---

## Verification Gate
1. `npm run typecheck`, `npm test`, dan `npm run build` lulus.
2. Jalankan Hallmark `sloplint --scope component` pada `entrypoints/content/ui`: 0 Floor FAIL.
3. Uji ketiga mode (`Strict`, `Middle`, `Low`) pada halaman uji HTML lokal (`<textarea>`, `contenteditable`, dropzone, `<input type="file">`) dan minimal 1 web app nyata (GitHub comment box / Discord / WhatsApp Web):
   - Nol *infinite loop* saat re-dispatch.
   - CSS situs target tidak memengaruhi tampilan Shadow DOM modal.
   - File hasil *Sensor & Kirim* benar-benar menutup seluruh area sensitif tanpa metadata EXIF.
