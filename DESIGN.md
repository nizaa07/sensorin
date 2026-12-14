# Design: Sensorin

The locked system (**Hallmark v2.0.0**). Every Hallmark run and UI phase (Phase 3 & Phase 5) reads this file first so the Popup, Shadow DOM Overlays, and Options/Vault Dashboard share one unmistakable, precision-engineered visual language.

---

## System

- **Genre:** `modern-minimal`
- **Scope:** `app screen` (`sloplint --scope app` for Popup & Dashboard; `sloplint --scope component` for Shadow DOM overlays)
- **Theme:** **Cobalt** (`dealt 2/3, seed sensorin-local-browser-dlp-b4c2·da42da10·2026-12-13·r0`)
- **Axes:** `light` (cool near-white paper, L 98.6, H 250) / `grotesk-sans` (Familjen Grotesk + IBM Plex Sans) / `cool` (electric cobalt, H 258) · **posture:** `restrained`
- **Signature Object:** **Inspector Gambar & Redaksi Bounding Box** — pratinjau screenshot pada panel *graphite* dengan kotak deteksi presisi dan sakelar 1-klik *Sensor & Kirim* / *Tampilkan Gambar Asli*.

---

## Tokens

`src/styles/tokens.css` menjadi satu-satunya sumber kebenaran (*single source of truth*). Tailwind CSS **wajib** di-extend agar merujuk ke CSS custom properties ini (larangan keras memakai nilai literal seperti `bg-[#0f172a]` atau `text-[#3b82f6]` di luar blok token).

```css
/* Hallmark · shape: app screen · genre: modern-minimal · theme: Cobalt (2/3, seed sensorin-local-browser-dlp-b4c2·da42da10·2026-12-13·r0) · scope: app · v2.0.0 */
:root {
  /* Paper & Neutrals (hue 250-262) */
  --color-paper: oklch(98.6% 0.005 250);
  --color-paper-2: oklch(96.2% 0.008 252);
  --color-paper-3: oklch(93% 0.011 252);
  --color-ink: oklch(21% 0.028 262);
  --color-ink-2: oklch(36% 0.022 260);
  --color-muted: oklch(50% 0.018 258);
  --color-rule: oklch(90% 0.009 252);
  --color-rule-2: oklch(83% 0.012 252);

  /* Graphite (Image Inspector, Redaction Preview, Masked Secret Readouts) */
  --color-graphite: oklch(21% 0.024 262);
  --color-graphite-2: oklch(26.5% 0.026 262);
  --color-graphite-ink: oklch(93% 0.010 250);
  --color-graphite-muted: oklch(69% 0.022 256);

  /* Primary Signal (Electric Cobalt — max <5% area per screen) */
  --color-accent: oklch(52% 0.19 258);
  --color-accent-2: oklch(76% 0.13 254);
  --color-accent-wash: oklch(95% 0.028 256);
  --color-accent-ink: oklch(98.6% 0.005 250);
  --color-focus: oklch(52% 0.19 258);
  --color-accent-deep: oklch(43% 0.20 262);
  --color-accent-edge: oklch(39% 0.16 260);

  /* Semantic Status (Severity & Enforcement — restrained, high contrast >= 4.5:1) */
  --color-danger: oklch(52% 0.18 24);
  --color-danger-wash: oklch(96% 0.025 24);
  --color-danger-edge: oklch(42% 0.16 24);
  --color-warning: oklch(56% 0.14 72);
  --color-warning-wash: oklch(96% 0.03 78);
  --color-safe: oklch(48% 0.13 155);
  --color-safe-wash: oklch(96% 0.025 155);

  /* Keycap Controls */
  --color-key-face: oklch(99.4% 0.003 250);
  --color-key-edge: oklch(80% 0.016 254);

  /* Typography (Self-Hosted — ZERO external CDN requests in MV3) */
  --font-display: "Familjen Grotesk", system-ui, -apple-system, sans-serif;
  --font-body: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
  --font-outlier: "JetBrains Mono", ui-monospace, monospace;

  /* Fixed App Scale (ratio ~1.15, no fluid clamp headings) */
  --text-xs: 0.75rem;    /* 12px — tabular metadata */
  --text-sm: 0.875rem;   /* 14px — labels, table heads, controls */
  --text-md: 0.9375rem;  /* 15px — compact app body */
  --text-base: 1rem;     /* 16px — primary body */
  --text-lg: 1.1875rem;  /* 19px — section titles */
  --text-xl: 1.5rem;     /* 24px — page titles */
  --text-2xl: 2rem;      /* 32px — vault summary figures */

  /* Geometry, Hairlines & Depth */
  --radius-card: 8px;
  --radius-input: 6px;
  --radius-pill: 999px;
  --cut: 8px;
  --cut-l: 16px;
  --rule-hair: 1px;
  --shadow-card: 0 1px 2px oklch(21% 0.028 262 / 0.06);
  --shadow-key: 0 3px 0 0 var(--color-key-edge), 0 6px 8px -4px oklch(21% 0.028 262 / 0.28), inset 0 1px 0 oklch(100% 0 0 / 0.9);
  --shadow-key-accent: 0 3px 0 0 var(--color-accent-edge), 0 6px 8px -4px oklch(30% 0.12 260 / 0.45), inset 0 1px 0 oklch(100% 0 0 / 0.22);
  --shadow-key-press: inset 0 1px 2px oklch(21% 0.028 262 / 0.14);

  /* Motion (State only, never decorative) */
  --dur-micro: 120ms;
  --dur-short: 200ms;
  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);

  /* Tracking & Weight */
  --tracking-display: -0.028em;
  --display-weight: 600;
}
```

### Aturan Self-Hosted Fonts (Wajib MV3)
Karena Sensorin mematuhi **100% Local Processing (zero external network calls)**, jangan pernah memuat Google Fonts via `<link href="https://fonts.googleapis.com/...">`.
- Bundel `@fontsource/familjen-grotesk` (500, 600), `@fontsource/ibm-plex-sans` (400, 500), dan `@fontsource/jetbrains-mono` (400) secara lokal di bundle Vite/WXT (atau salin `.woff2` ke `public/fonts/` dan deklarasikan via `@font-face` di `src/styles/fonts.css`).
- Di dalam **Shadow DOM** (`entrypoints/content/ui/`), impor CSS token + `system-ui` fallback yang bersih agar injeksi overlay tetap instan dan tidak membocorkan request lintas-origin ke halaman host.

---

## The Floor (16 Aturan Non-Waivable Hallmark)

Setiap file `.vue` dan `.css` pada Phase 3 dan Phase 5 **wajib** mematuhi aturan dasar berikut:

1. **Token-only:** Nol warna literal hex/rgb/hsl dan nol `font-family` literal di luar `tokens.css`.
2. **No `transition: all`:** Hanya transisikan `transform`, `opacity`, `background-color`, `border-color`, atau `box-shadow`. Jangan pernah menganimasikan `width`, `height`, `top`, atau `left`.
3. **No italic accent word** di dalam heading roman.
4. **Overflow safety:** `overflow-x: clip` pada `html` dan `body` (Popup & Options). Jangan gunakan `overflow-x: hidden` atau `100vw`.
5. **Grid safety:** Track grid yang memuat gambar/preview wajib memakai `minmax(0, 1fr)`; heading membawa `overflow-wrap: break-word; min-width: 0`.
6. **Instant `:focus-visible`:** Setiap elemen interaktif wajib memiliki ring fokus `2px solid var(--color-focus)` dengan `outline-offset: 2px` yang muncul seketika (tanpa delay transisi).
7. **Reduced Motion:** Wajib mendukung `@media (prefers-reduced-motion: reduce)` yang mematikan seluruh transisi/animasi.
8. **No invented proof:** Dilarang keras membuat angka metrik palsu, testimoni, atau persentase fiktif. Tampilkan hanya data riil dari `wxt/storage` / `idb` (atau angka `0` saat kosong).
9. **No eyebrows & no tracked-caps labels:** Label, header tabel, tag kategori, dan tab navigasi memakai `Familjen Grotesk 500` atau `IBM Plex Sans 500`, *sentence case*, **tanpa** `uppercase` dan **tanpa** `tracking-widest`.
10. **No typographic clutter:** Dilarang menyambung metadata dengan middle-dot (`·`), menempelkan panah teks (`→`) pada label tombol, atau menggunakan titik status dekoratif (*decorative status dots*).
11. **No AI slop motifs:** Dilarang menggunakan gradien ungu-biru, *card* di dalam *card*, emoji sebagai ikon (gunakan SVG ikon monoline presisi, mis. Lucide stroke `1.75`), atau ilustrasi jendela OS/browser gambar tangan.
12. **App Screen Density:** Tinggi kontrol `32px–40px` (dengan area klik efektif `>= 40–44px` untuk aksi utama), permukaan datar dengan garis tipis `1px solid var(--color-rule)`, dan tabel lebih diutamakan daripada tumpukan *card* untuk daftar riwayat.
13. **Four Data States:** Setiap area pemuatan data (Daftar History Vault, Whitelist, Hasil Pemindaian) wajib mengimplementasikan **4 state**: `loading` (skeleton menyerupai bentuk konten), `empty` (penjelasan jelas + 1 aksi utama), `error` (penyebab + tombol coba lagi), dan `full`.
14. **Eight Control States:** Tombol dan input kunci mendukung: `default`, `hover`, `:focus-visible`, `:active`, `disabled`, `loading`, `error`, dan `success`.
15. **Restrained Cobalt:** Warna `--color-accent` (electric cobalt) hanya dipakai untuk aksi utama (*primary keycap*), fokus, dan tab/opsi terpilih — menjaga porsi warna aksen di bawah 5% layar.
16. **Voice & Copy (Bahasa Indonesia):** Deklaratif, spesifik, tenang, dan teknis seperti *changelog* yang baik — tanpa kata sifat hiperbolis. Contoh: *"Ditemukan 1 NIK dan 1 API key pada gambar ini."* (bukan *"Awas! Bahaya besar terdeteksi!"*).

---

## Controls & Surfaces Recipe

- **Keycap Buttons (`.key` / `.key--primary`):**
  - Tinggi `36px–40px`, tepi bawah fisik `3px` (`--shadow-key` / `--shadow-key-accent`), mengangkat `-1px` saat hover (`--dur-micro`) dan menekan `+2px` saat `:active`.
  - Tombol destruktif (*Hapus Semua*, *Reset Vault*, *Batalkan* saat blokir) menggunakan border `--color-danger-edge` dan teks `--color-danger` pada permukaan kertas atau konfirmasi dua langkah.
- **Segmented Mode Switcher (Strict / Middle / Low):**
  - Menggunakan baki cekung `--color-paper-3` dengan border `1px solid var(--color-rule-2)`; opsi aktif tampak ditekan menggunakan `--color-key-face` dan indikator tepi `--color-accent`.
- **Cut-Corner Panels (`.cut`):**
  - Panel utama dan modal menggunakan `1px solid var(--color-rule)` di atas `--color-paper` dengan sudut fallback `8px` (dan bevel dua sudut berlawanan via `@supports (corner-shape: bevel)`).
  - **Dilarang** menumpuk panel berbingkai di dalam panel berbingkai (*no card-inside-card*); gunakan pemisah garis tipis `1px solid var(--color-rule)` antar-bagian.
- **Graphite Inspector Surface (`.graphite`):**
  - Khusus untuk pratinjau screenshot + overlay `BoundingBox` dan pembacaan `maskedValue` (`JetBrains Mono`), memakai latar `--color-graphite` dan teks `--color-graphite-ink`.
- **Status Indicators:**
  - Teks dengan 1 ikon SVG kecil (bukan *pill badge* penuh warna mencolok). Nilai sensitif tersamarkan (`3273********0002`, `sk-proj-****9xA`) selalu memakai `--font-outlier` (`JetBrains Mono`) dengan `font-variant-numeric: tabular-nums`.

---

## Spesifikasi 3 Permukaan UI Sensorin

### 1. Shadow DOM Overlays (`entrypoints/content/ui/`)
- **Isolasi:** WXT `createShadowRootUi` (`name: 'sensorin-overlay'`, `z-index: 2147483647`). Seluruh CSS termasuk `tokens.css` disuntikkan ke dalam Shadow Root sehingga CSS situs target tidak pernah merusak layout.
- **`ScanningToast.vue`:** Panel ringkas kanan-bawah, ikon indikator putar tenang (statis saat `prefers-reduced-motion`), teks: *"Sensorin memindai gambar secara lokal..."*.
- **`LowAlertToast.vue`:** Muncul di mode `Low` bila temuan positif; menampilkan ringkasan jenis temuan + nilai tersamarkan (mono), tombol tutup, dan tautan *"Buka History Vault"*.
- **`ConfirmModal.vue` (Mode Middle):**
  - Layout dua kolom (`minmax(0, 1.15fr) minmax(0, 1fr)` pada layar lebar, bertumpuk di viewport sempit):
    - Kiri (`.graphite`): Pratinjau gambar dengan overlay kotak deteksi (*bounding box*) yang terkalibrasi.
    - Kanan (`--color-paper`): Daftar temuan bergaris tipis (label kategori, severity text+icon, `maskedValue` mono) + 3 aksi bawah: **Sensor & Kirim** (`.key--primary`), **Batalkan** (`.key`), dan tautan sekunder tenang **Tetap Kirim**.
- **`StrictBlockModal.vue` (Mode Strict):**
  - Struktur serupa `ConfirmModal`, namun header membawa aksen `--color-danger` terkendali (*"Unggahan diblokir oleh Mode Strict"*).
  - Tombol **Tetap Kirim** **tidak pernah dirender** di DOM. Hanya tersedia **Batalkan** dan (jika `strictAllowAutoBlur === true`) **Sensor & Kirim**.

### 2. Extension Popup (`entrypoints/popup/`)
- Lebar tetap `360px`, permukaan `--color-paper`, tanpa scroll horizontal (`overflow-x: clip`).
- **Baris 1 (Header):** Wordmark `Sensorin` (`Familjen Grotesk 600`) + Master Switch ON/OFF.
- **Baris 2 (Mode Penegakan):** 3-Way Segmented Switcher (`Strict` | `Middle` | `Low`) + satu kalimat deskripsi aktif yang ringkas.
- **Baris 3 (Domain Aktif):** Hostname tab aktif (`JetBrains Mono` pada permukaan `--color-paper-2`) + tombol toggle 1-klik *"Whitelist situs ini"* / *"Hapus dari whitelist"*.
- **Baris 4 (Ringkasan & Aksi):** Dua angka riil tabular (*Diblokir*, *Disensor*) tanpa kotak ikon dekoratif + tombol penuh `.key--primary`: **"Buka Dashboard & History Vault"**.

### 3. Options / Dashboard & History Vault (`entrypoints/options/`)
- Container terpusat dengan `max-width: 1120px`, latar `--color-paper-2`, panel konten utama `--color-paper` berbingkai `1px solid var(--color-rule)`.
- Navigasi 3 tujuan utama (**Pengaturan Mode & Deteksi**, **History Vault**, **Keamanan Vault**) menggunakan rail navigasi ringkas di kiri (`220px`, runtuh ke tab atas di bawah `60rem`).
- **History Vault — 3 Lifecycle States + 4 Data States:**
  - *Not Initialized:* Formulir pembuatan Master Password/PIN dengan indikator kekuatan password (meter sel mono, bukan bar gradien pelangi), konfirmasi password, dan penjelasan enkripsi lokal.
  - *Locked:* Layar kunci bersih di tengah dengan input password, pesan error eksplisit bila salah, dan tautan pemulihan berisiko *"Reset Vault (Hapus Semua Data)"* dengan dialog konfirmasi ketik ulang.
  - *Unlocked:* Top bar status kunci + hitung mundur auto-lock (`tabular-nums`) + tombol **Kunci Sekarang** + **Hapus Semua**. Filter inline (mode, aksi, rentang tanggal) tersinkron dengan hash/query URL. Daftar riwayat menggunakan **tabel bergaris tipis** (*tables before cards*): Waktu, Domain, Mode, Aksi, dan Ringkasan Temuan.
  - *Detail Drawer:* Menggeser masuk dari kanan (`transform: translateX(...)`), menampilkan screenshot mentah pada permukaan `.graphite` dengan **blur bawaan (`filter: blur(18px)`)** untuk mencegah *shoulder-surfing*, tombol sakelar **"Tampilkan Gambar Asli"**, sakelar **"Tampilkan Bounding Box"**, rincian temuan lengkap, dan tombol **Hapus Entri**.

---

## Motion

- **Character:** `brisk` (`--dur-micro: 120ms`, `--dur-short: 200ms`).
- Nol *bounce*, nol *parallax*, nol animasi masuk halaman (*no reveal on load* pada app screen).
- Di bawah `@media (prefers-reduced-motion: reduce)`, semua transisi berdurasi `0.01ms`.

---

## Exports & Verification

- `src/styles/tokens.css` & `src/styles/base.css` (berisi Hallmark stamp di baris 1).
- Verifikasi otomatis di akhir Phase 3 dan Phase 5:
  - `node <hallmark-skill-dir>/scripts/sloplint.mjs entrypoints/popup entrypoints/options --genre modern-minimal --scope app`
  - `node <hallmark-skill-dir>/scripts/sloplint.mjs entrypoints/content/ui --genre modern-minimal --scope component`
