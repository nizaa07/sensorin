# Sensorin — Browser Data Loss Prevention (DLP) 100% Lokal

## 1. Apa itu Sensorin?
**Sensorin** adalah ekstensi browser Chrome (*Manifest V3*) berbasis **100% lokal (on-device)** yang berfungsi sebagai **Data Loss Prevention (DLP)** untuk mencegah kebocoran data sensitif sebelum data tersebut terkirim ke internet.

Sensorin memindai **gambar/screenshot, dokumen PDF, dan teks** secara langsung di browser saat pengguna melakukan *paste* (`Ctrl+V`), *drag & drop*, maupun *file upload*—tanpa pernah mengirimkan gambar, teks, atau kredensial pengguna ke server eksternal maupun API pihak ketiga.

---

## 2. Landasan Masalah
Kebocoran data di era kerja digital dan AI sering terjadi bukan karena peretasan canggih, melainkan **kelalaian pengguna sehari-hari** di browser:
- **Berbagi Screenshot & Dokumen ke AI / Chat:** Pengguna sering menempel (*paste*) screenshot KTP, Kartu Keluarga, slip gaji, kartu debit, kode OTP, atau konfigurasi `.env` ke layanan AI (ChatGPT, Claude, Gemini) atau grup chat (WhatsApp Web, Discord, Slack).
- **Kredensial Developer di Clipboard:** Developer kerap tanpa sengaja menempel potongan JSON berisi `Bearer` token, JWT, API key (`sk-`, `ghp_`, `AKIA`), atau *database connection string* ke forum publik, GitHub issue, atau kolom komentar.
- **Foto e-KYC & Selfie dengan KTP:** Pengguna sering mengunggah foto selfie memegang KTP (termasuk dalam posisi kartu terbalik atau miring) tanpa menyadari risiko penyalahgunaan identitas dan biometrik wajah.
- **Solusi DLP Konvensional Mengirim Data ke Cloud:** Banyak alat DLP perusahaan justru mengirim salinan file/teks pengguna ke server cloud untuk diperiksa—yang menimbulkan risiko privasi baru. Sensorin hadir untuk memutus ketergantungan cloud tersebut.

---

## 3. Fitur-Fitur Sensorin

### A. Pemindaian Multi-Format 100% Lokal
1. **Pemindaian Gambar & Screenshot (PaddleOCR ONNX + ZXing WASM):**
   - Mendeteksi teks sensitif pada screenshot UI (termasuk tema gelap maupun kartu metalik/*embossed*).
   - Mendeteksi QR Code, PDF417, dan Aztec berbahaya seperti tautan 2FA (`otpauth://`), QR login sesi WhatsApp/Discord/Telegram, serta *boarding pass*.
2. **Deteksi Wajah & Selfie dengan KTP (*e-KYC*) + Pemulihan Orientasi:**
   - Menggunakan model ONNX lokal (*UltraFace*) untuk mendeteksi wajah pada foto selfie dan pasfoto KTP.
   - Otomatis mendeteksi dan memutar salinan pemindaian (`180°`, `90°`, `270°`) bila kartu KTP berada dalam posisi terbalik/miring, lalu memetakan kotak sensor kembali ke posisi tepat di foto asli.
   - Mendukung **Auto-Blur Wajah** otomatis saat menekan **Sensor & Kirim**.
3. **Pemindaian Dokumen PDF Lokal (`pdfjs-dist` + `pdf-lib`):**
   - Memindai file `.pdf` (hingga batas aman 15 MB / 3 halaman awal) secara *hybrid*: jalur cepat ekstraksi teks untuk PDF digital dan jalur render Canvas + OCR untuk PDF hasil *scan*.
   - Mampu membuat ulang file `sensorin_redacted_*.pdf` dengan area sensitif yang sudah ditutup permanen.
4. **Pemindaian Teks Paste Instan:**
   - Memeriksa teks yang di-*paste* (`Ctrl+V`) secara instan di browser untuk menangkap NIK, JSON berisi `Bearer` token, JWT, API key, dan variabel `.env`.

### B. Kategori Deteksi & Klasifikasi Risiko Terstandar
Sensorin mengelompokkan temuan ke tingkat risiko **High**, **Medium**, dan **Low** mengacu pada **UU PDP (UU No. 27/2022)**, **NIST SP 800-122**, **PCI-DSS v4.0**, dan **OWASP Secrets Management**:
- **Identitas Indonesia (`id_pii`):** NIK 16 digit (validasi kode wilayah & tanggal lahir pria/wanita), No. KK, NPWP 15/16 digit, Passport MRZ (check-digit ICAO), dan Selfie dengan KTP (`id-selfie-ktp`).
- **Finansial (`financial`):** Nomor kartu kredit/debit (validasi algoritma **Luhn** + fallback konteks kartu Indonesia seperti BRI/BritAma/BCA/Mandiri/BNI/Mastercard/Visa), kode OTP/PIN kontekstual, dan *crypto seed phrase* BIP-39 (12/24 kata).
- **Kredensial Developer (`credential`):** AWS, OpenAI, GitHub, Google, Stripe, Midtrans, Xendit, Telegram Bot, JWT, `Authorization: Bearer`, Private Key, URI database, dan `.env` ber-entropi tinggi.
- **QR & Barcode (`qr_code`):** Tautan 2FA (`otpauth://`), QR login sesi, dan *boarding pass*.

### C. 3 Mode Penegakan & Kontrol Situs
- **Strict (Blokir Keras):** Langsung menghentikan unggahan yang mengandung data sensitif tanpa tombol bypass mentah (opsional mengizinkan **Sensor & Kirim** jika diaktifkan).
- **Middle (Konfirmasi + Sensor 1-Klik):** Menahan unggahan, menampilkan pratinjau *bounding box* temuan, dan memberi 3 pilihan: **Batalkan**, **Sensor & Kirim**, atau **Tetap Kirim**.
- **Low (Pasif):** Membiarkan unggahan berjalan dan menampilkan notifikasi peringatan lokal (*toast*) jika terdeteksi data sensitif.
- **Domain Whitelist:** Pengecualian 1-klik untuk situs tepercaya tertentu langsung dari Popup atau Dashboard.

### D. Zero-Knowledge Encrypted History Vault
- Riwayat deteksi beserta screenshot mentahnya disimpan terenkripsi di **IndexedDB** menggunakan **Web Crypto API** (*RSA-OAEP 2048-bit + AES-GCM 256-bit + PBKDF2 600.000 iterasi*).
- Catatan baru dapat ditulis dalam keadaan terkunci (*locked*), namun hanya dapat dibuka dan dilihat setelah pengguna memasukkan **Master Password/PIN**, lengkap dengan fitur *auto-lock* dan pengaburan gambar anti-intip (*shoulder-surfing protection*).

---

## 4. Cara Kerja Sensorin
Secara ringkas, Sensorin bekerja melalui 4 tahapan lokal yang terisolasi:

1. **Intersepsi Input (*Content Script*):**
   Sensorin memasang *capture-phase listener* pada event `paste`, `drop`, dan `change` (`<input type="file">`). Pada mode *Middle* dan *Strict*, pengiriman ditahan sementara sebelum menyentuh skrip halaman web.
2. **Pemrosesan Terisolasi (*Offscreen Document*):**
   File gambar atau PDF dikirim melalui *long-lived Port* internal ke **Offscreen Document** (bukan ke server luar). Di sini berjalan *PaddleOCR ONNX*, *UltraFace ONNX*, *ZXing WASM*, dan *PDF.js* secara 100% offline.
3. **Evaluasi Aturan & Koordinat:**
   Hasil ekstraksi teks, QR, dan wajah divalidasi oleh *Rule Engine* (Luhn, struktur NIK, Shannon entropy, konteks kata kunci) untuk menghasilkan daftar temuan, tingkat risiko, nilai bertopeng (*masked*), dan koordinat *Bounding Box*.
4. **Penegakan & Penyensoran (*Shadow DOM UI*):**
   Peringatan ditampilkan di dalam **Shadow DOM** agar tidak rusak oleh CSS situs tujuan. Jika pengguna memilih **Sensor & Kirim**, Sensorin menggambar ulang gambar/PDF di Canvas bersih, menutup seluruh area sensitif (+ wajah) dengan blok sensor permanen sekaligus menghapus metadata EXIF, lalu mengirim ulang file bersih tersebut ke halaman web.

---

## 5. Mengapa Sensorin Penting?
- **Privasi Absolut (Zero Cloud Leakage):** Tidak ada pihak ketiga—termasuk pembuat ekstensi—yang pernah melihat screenshot, KTP, atau API key Anda.
- **Mencegah Kerugian Finansial & Pencurian Identitas:** Sekali NIK, foto selfie KTP, nomor kartu debit, atau *seed phrase* terunggah ke chat publik atau log eksternal, data tersebut hampir mustahil ditarik kembali.
- **Kepatuhan Regulasi (UU PDP):** Membantu individu maupun organisasi di Indonesia mengurangi risiko pelanggaran data pribadi sesuai amanat UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
- **Aman untuk Alur Kerja AI Modern:** Memberi pengguna rasa aman saat berkolaborasi dengan AI (*LLM*) dan aplikasi web harian tanpa harus mengorbankan kecepatan kerja.

---

## 6. Target Pengguna Sensorin
1. **Software Engineer, DevOps & QA:**
   Yang sering menyalin log, payload JSON, file `.env`, token API, atau screenshot error ke ChatGPT, GitHub, Jira, dan Slack.
2. **Pengguna Umum & Pekerja Kantoran:**
   Yang sering mengunggah atau mengirim foto KTP, KK, NPWP, kartu ATM/debit, slip gaji, atau dokumen PDF pribadi melalui browser.
3. **Tim Operasional, HR & Customer Support:**
   Yang menangani data identitas pelanggan/kandidat setiap hari dan membutuhkan pengaman tambahan agar data sensitif tidak salah kirim ke kanal eksternal.
4. **Pengguna Ekosistem Web3 / Kripto & Privacy-Conscious Users:**
   Yang ingin memastikan *seed phrase* (BIP-39), kode 2FA QR, dan aset sensitif lainnya tidak pernah bocor akibat salah paste atau unggah.
