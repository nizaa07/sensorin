# Sensorin — Matriks & Standar Klasifikasi Tingkat Risiko

Dokumen ini menjelaskan dasar klasifikasi tingkat risiko (`high`, `medium`, `low`) yang ditampilkan Sensorin pada modal peringatan, toast, dan History Vault. Klasifikasi disusun dengan mengacu pada empat standar keamanan & privasi data:

1. **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)** — khususnya Pasal 4 terkait *Data Pribadi Spesifik* vs *Data Pribadi Umum*.
2. **NIST SP 800-122** (*Guide to Protecting the Confidentiality of PII*) — penilaian dampak kerahasiaan PII (*Low*, *Moderate*, *High*) berdasarkan *identifiability* dan kombinasi konteks data.
3. **PCI-DSS v4.0** — kewajiban proteksi & penyensoran (*masking/redaction*) terhadap **PAN** (*Primary Account Number*) dan **SAD** (*Sensitive Authentication Data*).
4. **OWASP Secrets Management Cheat Sheet** — pemisahan kredensial ber-prefix/kriptografi aktif dengan temuan heuristik berbasis entropi.

---

## Ringkasan 3 Tingkat Risiko

| Tingkat Risiko | Kriteria Standar | Acuan | Contoh di Sensorin |
| --- | --- | --- | --- |
| **`high` (Tinggi / Kritis)** | Pengenal unik nasional, data keuangan/pembayaran tervalidasi, aset kripto, atau kredensial aktif yang langsung membuka akses sistem/dana. | UU PDP Pasal 4, NIST High, PCI-DSS v4.0, OWASP Active Secrets | NIK, No. KK, Passport MRZ, Kartu valid Luhn, OTP/PIN, Seed Phrase BIP-39, AWS/OpenAI/GitHub/Midtrans/Xendit Key, JWT, Private Key, DB URI, `Bearer` Token, QR 2FA (`otpauth://`), secret `.env`/`JSON` entropi tinggi. |
| **`medium` (Sedang / Moderat)** | Pengenal administratif tunggal tanpa konteks PII lain, atau kandidat rahasia heuristik dengan entropi sedang yang perlu verifikasi pengguna. | NIST SP 800-122 Moderate, OWASP Heuristic Secrets | NPWP tunggal (naik ke `high` jika muncul bersama NIK/KK), secret generik `.env` (`3.0 <= H < 3.8`) atau JSON (`2.8 <= H < 3.6`), kandidat kartu fisik non-Luhn (`fin-card-context`). |
| **`low` (Rendah / Informasi)** | Aturan kustom internal pengguna atau indikator sensitivitas ringan yang cukup diberi peringatan. | NIST SP 800-122 Low | Aturan `custom` di masa depan. |

---

## Pemetaan Per Rule (`ruleId`)

### Identitas Indonesia (`id_pii`)
- `id-nik-16` (NIK 16 digit valid wilayah & tanggal lahir): **`high`**
- `id-kk-16` (Nomor Kartu Keluarga): **`high`**
- `id-passport-mrz` (Passport MRZ ICAO check-digit valid): **`high`**
- `id-npwp-15`, `id-npwp-16` (NPWP): **`medium`** saat berdiri sendiri; otomatis meningkat ke **`high`** apabila terdeteksi bersama NIK atau No. KK dalam gambar/teks yang sama (sesuai prinsip *combined fields* NIST SP 800-122).

### Finansial (`financial`)
- `fin-card-luhn` (Kartu Kredit/Debit lolos Luhn): **`high`** (PCI-DSS PAN)
- `fin-otp-pin` (Kode OTP/PIN kontekstual): **`high`** (PCI-DSS SAD)
- `fin-bip39-seed` (Crypto Seed Phrase 12/24 kata): **`high`**
- `fin-card-context` (Kandidat 4×4 digit kartu fisik dengan konteks kartu, gagal Luhn akibat *noise* OCR): **`medium`**

### Kredensial Developer (`credential`)
- `cred-aws-key`, `cred-openai-key`, `cred-github-token`, `cred-google-api`, `cred-stripe-live`, `cred-telegram-bot`, `cred-midtrans-server`, `cred-xendit-prod`, `cred-jwt`, `cred-private-key`, `cred-db-uri`, `cred-bearer-token`: **`high`**
- `cred-env-secret`: **`high`** jika Shannon entropy `>= 3.8`, **`medium`** jika `3.0 <= entropy < 3.8`
- `cred-json-secret`: **`high`** jika Shannon entropy `>= 3.6`, **`medium`** jika `2.8 <= entropy < 3.6`

### QR & Barcode (`qr_code`)
- `qr-otpauth`, `qr-session-login`, `qr-boarding-pass`: **`high`**
