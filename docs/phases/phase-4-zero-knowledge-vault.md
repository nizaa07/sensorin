# Phase 4: Zero-Knowledge Encrypted History Vault (Web Crypto + IndexedDB)

**Goal:** Menyimpan riwayat deteksi **Sensorin** — termasuk **screenshot mentah**, **daftar temuan**, **domain sumber**, **aksi penegakan**, dan **waktu deteksi** — secara terenkripsi *at-rest* di IndexedDB dengan perlindungan kriptografi Zero-Knowledge sehingga pencatatan tetap bekerja saat vault terkunci dan hanya bisa dibuka dengan Master Password/PIN pengguna.

---

## Prasyarat
- Phase 3 lulus Verification Gate.
- Ikuti spesifikasi kriptografi dan proteksi memori di [docs/SECURITY.md](../SECURITY.md) § 3 secara ketat.

---

## Rincian Tugas

### 4.1 Native Web Crypto Module (`src/vault/crypto.ts`)
Semua operasi kripto wajib menggunakan `crypto.subtle` & `crypto.getRandomValues`:

1. **`initializeVault(password: string)`:**
   - Generate keypair `RSA-OAEP` (2048-bit, `SHA-256`).
   - Ekspor `publicKey` sebagai JWK → simpan di `wxt/storage` (`local:vault_meta`).
   - Generate `salt` acak (16 byte) dan `iv` acak (12 byte).
   - Derive wrapping key `AES-GCM 256-bit` dari `password` dengan `PBKDF2` (**600,000 iterasi**, `SHA-256`).
   - Ekspor `privateKey` sebagai `pkcs8`, enkripsi dengan AES-GCM wrapping key, dan simpan `{ encryptedPrivateKey, salt, iv, version: 1, kdfIterations: 600000 }` di `chrome.storage.local`.
   - **Larangan Mutlak:** Jangan pernah menyimpan plaintext password atau plaintext private key di storage mana pun.
2. **`encryptHistoryEntry(publicKeyJwk, payload)` (Write-While-Locked):**
   - Generate ephemeral key `AES-GCM 256-bit` baru + `iv` acak 12 byte per entri.
   - Enkripsi JSON UTF-8 dari `{ rawImageDataUrl, findings, pageUrl, hostname, actionTaken, mode, detectedAt }`.
   - Ekspor raw bytes kunci AES epiferal dan bungkus (*encrypt*) menggunakan `publicKey` (`RSA-OAEP`).
   - Kembalikan `{ id, createdAt, version, encryptedKey, iv, ciphertext }` (hanya `id` dan `createdAt` yang tidak dienkripsi untuk kebutuhan sorting dan *retention pruning*).
3. **`unlockVault(password)` & `decryptHistoryEntry(privateKey, record)`:**
   - Derive wrapping key dari `password` + `salt`, dekripsi `encryptedPrivateKey` dan impor menjadi `CryptoKey` (`decrypt` only).
   - Lempar `InvalidCredentialsError` (dengan jeda UX ringan ~300ms) bila password salah.
   - Dekripsi satu entri: unwrap kunci AES dengan `privateKey`, lalu dekripsi `ciphertext` dengan AES-GCM dan validasi hasil parse menggunakan Zod.
4. **`changeMasterPassword(oldPassword, newPassword)`:**
   - Verifikasi `oldPassword` untuk memulihkan `privateKey` di memori, lalu generate `salt` & `iv` baru dan enkripsi ulang `privateKey` dengan KEK baru tanpa mengubah pasangan kunci RSA (riwayat lama tetap terbaca utuh).

### 4.2 Volatile Vault Session (`src/vault/session.ts`)
- Menyimpan referensi `privateKey: CryptoKey | null` **hanya di memori volatile** halaman Options/Dashboard (bukan di storage atau Background).
- Menyediakan timer hitung mundur otomatis (`vaultAutoLockMinutes`, default 5 menit) yang ter-reset pada aktivitas pengguna dan otomatis mengosongkan `privateKey` + memanggil callback pembersihan state UI saat timeout atau saat tab ditutup (`beforeunload`/`pagehide`).

### 4.3 IndexedDB Repository (`src/vault/db.ts` via `idb`)
- Database: `sensorin_vault` (version 1).
- Object store: `history` dengan `keyPath: 'id'` dan index `by-createdAt` pada `createdAt`.
- Method yang disediakan:
  - `saveEncryptedRecord(record)`
  - `listEncryptedRecords()` (urut terbaru ke terlama)
  - `deleteRecord(id)`
  - `clearAllRecords()`
  - `enforceRetentionLimit(maxItems)` (otomatis menghapus entri tertua bila melebihi batas, default `50`).

### 4.4 Integrasi Lifecycle Vault di Background
- Hubungkan alur Phase 3 di `entrypoints/background.ts`:
  - Saat data sensitif terdeteksi **dan** Vault sudah terinisialisasi (`publicKeyJwk` tersedia): enkripsi payload via `encryptHistoryEntry()` dan simpan ke IndexedDB + jalankan `enforceRetentionLimit()`, bahkan saat Vault sedang terkunci.
  - Saat Vault **belum** diinisialisasi: **jangan** simpan gambar mentah unencrypted ke IndexedDB; cukup perbarui statistik agregat non-sensitif (`totalBlocked`, `totalRedacted`, `totalNotified`) dan tandai status `needsVaultSetup: true` agar UI mendorong pengguna membuat Master Password.
- Sediakan fungsi destructive **`resetVault()`** yang menghapus seluruh isi IndexedDB `sensorin_vault` dan menghapus `vault_meta` dari `chrome.storage.local` secara bersih.

### 4.5 Unit Tests (`tests/vault/crypto.test.ts`)
- Uji round-trip `initializeVault` → `encryptHistoryEntry` → `unlockVault` → `decryptHistoryEntry`.
- Uji kegagalan bersih (`InvalidCredentialsError`) saat password salah.
- Uji `changeMasterPassword` tetap dapat mendekripsi entri yang dienkripsi sebelum pergantian password.

---

## Deliverables
- `src/vault/types.ts`, `src/vault/crypto.ts`, `src/vault/db.ts`, `src/vault/session.ts`
- Integrasi write-while-locked & reset di `entrypoints/background.ts`
- `tests/vault/crypto.test.ts`

---

## Verification Gate
1. `npm run typecheck`, `npm test`, dan `npm run build` lulus.
2. Inspeksi Chrome DevTools → Application → IndexedDB (`sensorin_vault`) setelah deteksi terjadi dalam kondisi terkunci: hanya ciphertext Base64 buram yang terlihat, nol teks NIK/API key/domain/URL gambar yang terbaca.
3. Password salah gagal rapi; password benar mendekripsi gambar mentah + temuan + tanggal; idle timeout mengunci vault dan menghapus kunci dari memori secara otomatis.
