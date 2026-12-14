# Phase 5: Popup Controller & Full Settings / Encrypted Vault Dashboard

**Goal:** Membangun antarmuka Vue 3 + Tailwind CSS yang cepat, bersih, dan presisi untuk **Sensorin** meliputi pengontrol cepat (Popup) serta Dashboard Pengaturan & History Vault berbasis kredensial (Options Page), seluruhnya mematuhi sistem desain **Hallmark v2.0.0 Cobalt** ([DESIGN.md](../../DESIGN.md)).

---

## Prasyarat
- Phase 4 lulus Verification Gate.
- Wajib mengikuti seluruh 16 aturan Floor dan spesifikasi permukaan App Screen di [DESIGN.md](../../DESIGN.md):
  - Self-hosted fonts (`Familjen Grotesk`, `IBM Plex Sans`, `JetBrains Mono`) tanpa request eksternal.
  - Token-only (nol warna literal di luar `tokens.css`), nol `transition: all`, nol eyebrow/tracked-caps label, nol emoji sebagai ikon, nol card-inside-card.
  - Seluruh area data memiliki **4 states** (`loading`, `empty`, `error`, `full`) dan kontrol memiliki **8 states**.
  - Seluruh copy menggunakan Bahasa Indonesia natural, tenang, dan deklaratif.

---

## Rincian Tugas

### 5.1 Vue Composables (`src/composables/`)
Pisahkan logika state & komunikasi dari komponen tampilan:
- `useSettings.ts`: membaca & memperbarui `ExtensionSettings` via `wxt/storage` dengan sinkronisasi real-time (`watch`) ke Popup, Options, dan Content Script.
- `useCurrentTab.ts`: membaca `hostname` tab aktif (`chrome.tabs.query({ active: true, currentWindow: true })` via `activeTab`) dan menyediakan aksi toggle 1-klik whitelist.
- `useVault.ts`: mengelola status Vault (`uninitialized` | `locked` | `unlocked`), proses setup/unlock/lock/reset, hitung mundur auto-lock (`tabular-nums`), dekripsi daftar riwayat, pembersihan memori total saat terkunci/unmount, dan `URL.revokeObjectURL`.

### 5.2 Extension Popup (`entrypoints/popup/`)
Lebar tetap `360px`, permukaan `--color-paper`, tanpa scroll horizontal:
- **Header:** Wordmark **Sensorin** + Master ON/OFF toggle switch.
- **3-Way Enforcement Mode Switcher:** Segmented keycap tray (`Strict` | `Middle` | `Low`) disertai satu kalimat penjelasan perilaku mode aktif dalam Bahasa Indonesia.
- **Domain Aktif & Whitelist:** Menampilkan `hostname` situs aktif (`JetBrains Mono`) + tombol toggle 1-klik **"Whitelist Situs Ini"** / **"Hapus dari Whitelist"**.
- **Statistik & Navigasi:** Ringkasan angka deteksi riil (`tabular-nums`, tanpa angka fiktif) + tombol primary `.key--primary` **"Buka Dashboard & History Vault"** (`chrome.runtime.openOptionsPage()`).

### 5.3 Options / Dashboard Page (`entrypoints/options/`)
Container terpusat (`max-width: 1120px`), navigasi rail kiri ringkas (`220px`, runtuh ke tab atas di bawah `60rem`) dengan 3 tujuan utama:

1. **Tab 1 — Pengaturan Mode & Deteksi (`DetectionSettingsView.vue`):**
   - Pemilih Enforcement Mode (`Strict`, `Middle`, `Low`) + sub-opsi khusus mode Strict: *"Izinkan Sensor & Kirim sebagai jalan keluar aman"*.
   - Toggle per kategori deteksi:
     - Identitas Indonesia (NIK, No. KK, NPWP, Passport MRZ)
     - Finansial (Kartu Kredit/Debit, OTP/PIN, Crypto Seed Phrase)
     - Kredensial Developer (API Key, JWT, Private Key, DB URI, `.env`)
     - QR & Barcode Sensitif (`otpauth://`, QR Login, Boarding Pass)
   - Pengelola **Whitelisted Domains** (input validasi hostname + tambah/hapus instan + state empty/error).
2. **Tab 2 — History Vault (`HistoryVaultView.vue`):**
   - **State A (Belum Diinisialisasi):** `VaultSetupForm.vue` — formulir Master Password/PIN dengan meter kekuatan sel mono, field konfirmasi, dan penjelasan enkripsi lokal Web Crypto API.
   - **State B (Terkunci):** `VaultLockScreen.vue` — form buka kunci bersih dengan penanganan `InvalidCredentialsError` yang jelas + tautan pemulihan *"Reset Vault (Hapus Semua Data)"* dengan konfirmasi destruktif dua langkah.
   - **State C (Terbuka):**
     - Top bar: status terbuka, sisa waktu auto-lock (`tabular-nums`), tombol **"Kunci Sekarang"**, dan **"Hapus Semua History"** (dengan konfirmasi).
     - Baris filter inline (mode, aksi: `blocked` / `redacted` / `bypassed` / `notified`, dan rentang tanggal) yang tersinkron dengan query/hash URL.
     - Daftar riwayat berbasis **tabel bergaris tipis** (*tables before cards*): Waktu, Domain, Mode, Aksi, dan Ringkasan Temuan (`label` + `maskedValue` mono), lengkap dengan state `loading` (skeleton), `empty`, dan `error`.
     - **Detail Drawer (`DetailDrawer.vue`):** Menampilkan screenshot mentah pada panel `.graphite` dalam keadaan **blur default** (*anti shoulder-surfing*) + tombol **"Tampilkan Gambar Asli"**, sakelar overlay **Bounding Box**, rincian seluruh temuan, dan tombol **Hapus Entri**.
3. **Tab 3 — Keamanan Vault (`VaultSecurityView.vue`):**
   - Form **Ganti Master Password** (verifikasi password lama + password baru + konfirmasi; re-wrap `privateKey` tanpa kehilangan riwayat).
   - Pengaturan **Auto-Lock Timeout** (`1`, `5`, `15`, `30` menit).
   - Pengaturan **Batas Penyimpanan History** (`20`, `50`, `100` item).

---

## Deliverables
- `src/composables/useSettings.ts`, `src/composables/useCurrentTab.ts`, `src/composables/useVault.ts`
- `src/styles/fonts.css` (self-hosted fonts)
- `entrypoints/popup/*`
- `entrypoints/options/*`

---

## Verification Gate
1. `npm run typecheck`, `npm test`, dan `npm run build` lulus.
2. Jalankan Hallmark `sloplint --scope app` pada `entrypoints/popup` dan `entrypoints/options`: 0 Floor FAIL.
3. Mengubah Enforcement Mode di Popup langsung mengubah perilaku Content Script di tab terbuka **tanpa reload halaman**.
4. Mengganti Master Password di Tab 3 berhasil dan seluruh screenshot terenkripsi sebelumnya tetap dapat didekripsi menggunakan password baru.
5. Mengklik **"Kunci Sekarang"** langsung mengosongkan daftar terdekripsi dan menyembunyikan seluruh gambar mentah.
