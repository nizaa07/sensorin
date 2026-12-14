# Prompt Video Pengenalan **Sensorin** (fframes High-Craft Motion Graphics)

Dokumen ini berisi *master prompt* dan *storyboard* lengkap berdurasi **60 detik** untuk membuat video pengenalan **Sensorin** menggunakan **fframes** (Rust + SVG).  
Bahasa dan narasi ditujukan untuk **pengguna umum / awam**, sementara gaya visual dan animasi mengikuti standar *motion graphics* modern ala **Linear & Apple Keynote**—**tanpa** menggambar ulang atau meniru tampilan Dashboard/Popup UI aktual Sensorin.

---

## 1. Video Brief
- **Topic / Product:** Video pengenalan **Sensorin** — penjaga otomatis di browser untuk mencegah *human error* (salah kirim data sensitif) secara **100% lokal** di perangkat pengguna.
- **Format & Specs:** `1920x1080 @ 60fps` (opsional adaptasi `1080x1920 @ 60fps`), durasi total **60 detik**.
- **Target Aesthetic:** Modern high-craft tech / Linear & Apple keynote style — dark obsidian background (`#09090B`), crisp typography, luminous accents (`#0057D9` primary royal blue, `#2563EB` active blue highlights, `#D92D20` alert crimson for blocked/warning states, dan `#F59E0B` amber untuk peringatan), subtle glassmorphic cards, dan editorial precision.
- **Visual Rule (Penting):** Hindari menggambar atau meniru tampilan Dashboard/Popup UI Sensorin secara harfiah agar tidak berbeda dengan UI aktual. Gunakan **ikonografi vektor abstrak, kartu skematik minimalis, diagram alur simbolik, dan tipografi kinetik**.

---

## 2. Rich Motion & Choreography Rules (STRICT)
Avoid flat, robotic, or PowerPoint-style slides. The video must feel fluid, tactile, and alive on every frame:
- **Physics-First Easing:** Never use `Easing::Linear` for UI or typography entrances. Use `Easing::Spring { mass, stiffness, damping }` (leave end time open so springs settle naturally) for snappy physical elements, and custom `Easing::CubicBezier(0.16, 1.0, 0.3, 1.0)` (expo-out) for sleek editorial glides.
- **Layered & Staggered Motion:** Never pop an entire scene in at once. Stagger elements by `0.06s–0.12s` (background -> container/mask -> headline per-word/line -> micro-badges -> accent strokes).
- **Masked Typography & Kinetic Reveals:** Animate headlines emerging from SVG `<clipPath>` baselines with slight Y-translation + opacity + subtle tracking/scale shift, rather than plain fade-ins.
- **Seamless Scene Overlaps:** Define modular scenes with `Overlap` so outgoing elements morph, scale down, or wipe cleanly into incoming scenes (match cuts, continuous motion continuity, zero dead pauses).
- **Living Ambient Canvas:** Keep subtle continuous motion active even during "reading beats" (slow-drifting radial gradient glows, subtle perspective grid parallax, floating telemetry/micro-indicators, breathing borders, or animated SVG `stroke-dashoffset` connectors).
- **Visual Depth:** Create depth using layered parallax planes (foreground accents moving faster than background grids), soft drop shadows/glows, and crisp `1px` translucent borders (`rgba(255,255,255,0.12)`).

---

## 3. Master Prompt (Siap Pakai untuk `fframes`)

```text
Build a modern, high-craft 60-second motion graphics video (1920x1080 @ 60fps) using `fframes` (Rust + SVG) to introduce "Sensorin" — a 100% local browser guard that prevents human error when sending or pasting sensitive data.

STRICT RULES:
1. Language & Audience: All on-screen text must be in clear, friendly Indonesian for everyday users. When mentioning OCR, keep it simple ("OCR Lokal PaddleOCR — membaca tulisan pada gambar langsung di perangkat").
2. No Actual UI Mockups: Do NOT generate or recreate Sensorin's actual extension popup or dashboard UI. Use abstract glassmorphic cards, symbolic vector icons (shield, image frame, clipboard icon, ID card silhouette, credit card silhouette, key icon, QR icon, lock icon), kinetic typography, and clean schematic diagrams.
3. No PDF mentions and NO "Pasang gratis di Google Chrome" text anywhere.
4. Aesthetic: Dark obsidian background (#09090B), luminous accents (#0057D9 royal blue, #2563EB active blue, #D92D20 alert crimson, #F59E0B amber), crisp 1px translucent borders (rgba(255,255,255,0.12)), and subtle radial glow/grid parallax.
5. Motion Choreography: Use `Easing::Spring` and `Easing::CubicBezier(0.16, 1.0, 0.3, 1.0)` (never `Easing::Linear` for entrances), stagger elements by 0.06s-0.12s, reveal headlines via SVG `<clipPath>` baselines, and connect all 6 scenes seamlessly with `Overlap`.

Follow this exact 60-second timeline:
- 00:00 - 00:08 (Scene 1 — Hook Masalah): Abstract glowing ID card & bank card silhouettes sliding toward an outgoing send-arrow, followed by a crimson (#D92D20) alert pulse and an unlocked icon drifting away. Headline: "Sekali terkirim, data pribadi tak bisa ditarik kembali."
- 00:08 - 00:18 (Scene 2 — Intro Sensorin + Deteksi Gambar & Clipboard Teks): Seamless match-cut into the luminous royal blue (#0057D9 / #2563EB) Sensorin shield emblem centered on the obsidian canvas, then split into two sleek glassmorphic input cards:
  1) "Gambar & Screenshot" (image frame icon — paste, drag & drop, upload)
  2) "Teks Clipboard" (clipboard icon — saat Ctrl+V / paste teks)
  Headline: "Sensorin — Memeriksa gambar & teks clipboard sebelum terkirim."
- 00:18 - 00:32 (Scene 3 — Apa Saja yang Bisa Dideteksi): Clean 2x2 staggered grid of abstract glassmorphic category cards with crisp icons:
  1) "Identitas Pribadi": KTP / NIK, KK, NPWP, Paspor, & Selfie KTP (termasuk posisi terbalik)
  2) "Data Finansial": Nomor Kartu Debit/Kredit, Kode OTP/PIN, & Seed Phrase Kripto
  3) "Kredensial Developer": API Key, Token Login (JWT/Bearer), Private Key, & .env
  4) "QR & Barcode Sensitif": QR 2FA & QR Login Sesi
- 00:32 - 00:44 (Scene 4 — 100% Lokal dengan OCR Lokal): Remove any "redaction/sensor button" focus here; instead, show an abstract schematic diagram inside a sealed local browser ring: an image/text enters a glowing "OCR Lokal (PaddleOCR) + Pemindai QR & Wajah" core inside the device, while an external "Server Luar" node stays completely disconnected with a crossed-out network line. Headline: "Diproses 100% lokal dengan OCR di perangkat Anda. Nol data dikirim ke server."
- 00:44 - 00:52 (Scene 5 — 3 Mode Penjagaan & Brankas Riwayat): Three sleek abstract glassmorphic pillars appear in stagger ("Strict — Blokir Total", "Middle — Konfirmasi Dulu", "Low — Peringatan Saja"), then morph into a glowing padlock emblem representing "Riwayat Terkunci Sandi Pribadi".
- 00:52 - 01:00 (Scene 6 — Outro): Radiant Sensorin shield logo centered with subtle radial glow and kinetic headline focused on preventing human error: "Hindari human error dalam pengiriman data. Lindungi bersama Sensorin."
```

---

## 4. Storyboard & Timestamp Detail (00:00 – 01:00)

| Timestamp | Adegan & Visual Abstrak (Tanpa Mockup UI) | Teks di Layar (*On-Screen Text*) | Narasi / *Voiceover* (Bahasa Awam) |
| :--- | :--- | :--- | :--- |
| **00:00 – 00:08** | **Scene 1 — Masalah Sehari-hari**<br>Di atas latar obsidian gelap (`#09090B`), siluet kartu KTP dan kartu bank meluncur ke arah panah kirim. Begitu melewati batas kirim, muncul gelombang peringatan merah (`#D92D20`) dan ikon gembok terbuka yang menjauh. | *"Sekali terkirim, data pribadi tak bisa ditarik kembali."* | *"Satu klik salah kirim foto KTP, kartu ATM, atau token rahasia ke chat maupun AI—data itu langsung keluar dan hampir mustahil ditarik kembali."* |
| **00:08 – 00:18** | **Scene 2 — Intro Sensorin: Gambar & Teks Clipboard**<br>Transisi *Overlap* mulus memunculkan perisai **Sensorin** berwarna biru kobalt (`#0057D9` / `#2563EB`), lalu bercabang menjadi 2 kartu *glassmorphic*: ikon **Gambar/Screenshot** dan ikon **Clipboard Teks**. | **Sensorin**<br>*"Memeriksa sebelum terkirim:"*<br>🖼️ **Gambar & Screenshot**<br>📋 **Teks Clipboard (`Ctrl+V`)** | *"Kenalkan **Sensorin** — penjaga otomatis di browser Anda. Setiap kali Anda mengunggah atau menempel **gambar** maupun **teks dari clipboard**, Sensorin langsung memeriksanya sebelum data benar-benar terkirim."* |
| **00:18 – 00:32** | **Scene 3 — Apa Saja yang Bisa Dideteksi?**<br>Empat kartu kategori *glassmorphic* muncul berurutan (*stagger*) dengan ikon vektor tajam masing-masing (Kartu ID, Kartu Bank, Kunci/Token, dan QR Code). | **Mendeteksi Data Sensitif:**<br>🪪 **Identitas:** KTP/NIK, KK, NPWP, Paspor & Selfie KTP<br>💳 **Finansial:** Kartu Bank, OTP/PIN & Seed Phrase<br>🔑 **Kredensial:** API Key, Token Bearer/JWT & `.env`<br>📱 **QR Sensitif:** QR 2FA & QR Login | *"Apa saja yang bisa dikenali? Mulai dari KTP, KK, NPWP, hingga selfie KTP meski kartunya terbalik; nomor kartu bank, kode OTP, dan seed phrase; kredensial developer seperti API key dan token login; sampai QR 2FA yang sensitif."* |
| **00:32 – 00:44** | **Scene 4 — 100% Lokal dengan OCR di Perangkat**<br>Diagram skematik cincin pelindung lokal: input gambar & teks masuk ke inti **"OCR Lokal (PaddleOCR)"** + pemindai QR & wajah di dalam perangkat, sementara ikon awan **"Server Luar"** di seberangnya terputus garis silang. | **100% Lokal di Perangkat Anda**<br>• Menggunakan **OCR Lokal (PaddleOCR)**<br>• **0%** data dikirim ke server mana pun | *"Semua pembacaan tulisan pada gambar dilakukan oleh **OCR Lokal (PaddleOCR)** langsung di dalam browser Anda. Artinya, tidak ada satu pun foto atau teks yang pernah dikirim ke server luar—seratus persen tetap di perangkat Anda."* |
| **00:44 – 00:52** | **Scene 5 — 3 Mode & Brankas Riwayat Terkunci Sandi**<br>Tiga pilar kartu abstrak muncul berurutan untuk **Strict**, **Middle**, dan **Low**, lalu menyatu (*morph*) menjadi ikon gembok bercahaya biru yang melambangkan brankas riwayat terkunci sandi. | **Atur Sesuai Kebutuhan:**<br>• **Strict:** Blokir total<br>• **Middle:** Konfirmasi dulu<br>• **Low:** Peringatan saja<br>🔒 *Riwayat terkunci sandi pribadi* | *"Anda bebas mengatur ketatnya penjagaan: blokir langsung, minta konfirmasi dulu, atau cukup beri peringatan. Semua riwayatnya pun tersimpan aman dan hanya bisa dibuka dengan kata sandi Anda sendiri."* |
| **00:52 – 01:00** | **Scene 6 — Outro (*Anti Human Error*)**<br>Logo perisai **Sensorin** membesar halus di tengah layar dengan kilau radial biru kobalt di atas grid obsidian yang hidup, diikuti tipografi penutup yang kuat. | **Sensorin**<br>*"Hindari human error dalam pengiriman data."* | *"Lengah satu detik bisa berakibat fatal. Hindari human error dalam pengiriman data—jaga privasi Anda setiap saat bersama **Sensorin**."* |

---

## 5. fframes Technical & QA Standards
- **Typography Safety:** Load real fonts from `media/` and always measure/fit text with `frame.text_width`, `frame.text_fit`, or `frame.text_break_lines` so nothing clips or overflows.
- **Performance:** Keep static SVG decorations literal for compile-time caching; wrap animated properties cleanly in `<g>` groups. Keep `render_frame` pure and panic-free.
- **Optional GPU Polish:** If the Skia GPU backend is available, use subtle `fframes::Shader` (e.g., film grain, soft mesh gradient, or glow) or `fframes::three_d` for hero elements. Otherwise, achieve maximum richness with pure SVG gradients, masks, and layered geometry.
- **Mandatory Visual Self-Review:** Before finishing, run the CLI checks and fix every issue:
  1. Run `timeline` and `inspect` — resolve all warnings/errors (zero clipped text, zero broken transforms).
  2. Generate a contact sheet with `strip -n 12` and motion path checks with `onion` on key transitions to verify pacing, spacing, and visual rhythm.
  3. Inspect hero moments with `frame` (and `--crop` on dense areas) to verify alignment, contrast, and margins. Iterate until the motion feels like a studio-grade production.
