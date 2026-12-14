# Phase 7 (Rencana Pengembangan): Text Paste DLP (NIK, JSON, Bearer Token & Kredensial Teks)

**Goal:** Memperluas kemampuan **Sensorin** agar tidak hanya memindai gambar/screenshot, tetapi juga mencegat dan menyensor **teks yang di-paste** (*clipboard text/plain*), termasuk JSON panjang, konfigurasi `.env`, header `Authorization: Bearer`, JWT, dan NIK dalam hitungan milisekon secara lokal.

---

## 1. Mengapa Sangat Memungkinkan & Cepat?

- **Tanpa OCR / Offscreen Round-Trip:** Teks clipboard sudah bersih (`clipboardData.getData('text/plain')`), sehingga tidak perlu melewati Canvas maupun `OnnxPaddleOcrEngine`.
- **Sub-5ms Execution:** Seluruh rule di `src/engine/rules/` (`id-pii`, `financial`, `credential`) adalah fungsi TypeScript murni yang dapat dieksekusi langsung secara sinkron (< 5 ms) di Content Script.
- **Zero False-Positive pada Teks Biasa:** Teks pendek (< 4 karakter) atau teks non-sensitif langsung lolos tanpa jeda yang terasa oleh pengguna.

---

## 2. Desain Arsitektur & Perubahan yang Diperlukan

### 2.1 Perluasan `RawRuleMatch` & Engine Redaksi Teks (`src/engine/rules/`)
- Tambahkan posisi karakter opsional (`startIndex?: number; endIndex?: number`) pada `RawRuleMatch` & `DetectionFinding` (atau tipe khusus `TextMatchSpan`) agar Sensorin tahu **posisi persis** rahasia di dalam blok teks/JSON.
- Tambahkan pola khusus struktur JSON / YAML di `credential.rule.ts`:
  - `"access_token": "..."`, `"refresh_token": "..."`, `"api_key": "..."`, `"client_secret": "..."`, `"password": "..."`, dan `"Authorization": "Bearer ..."`.
- Buat helper murni `redactTextContent(originalText, spans)` di `src/engine/text-redact.ts`:
  - Mengganti setiap span sensitif dengan `maskedValue` (contoh: `"token": "eyJhbG****0iIx"`) tanpa merusak indentasi atau struktur JSON lainnya.

### 2.2 Intersepsi `paste` Teks (`entrypoints/content/interceptor.ts`)
- Di `onPaste(event: ClipboardEvent)`:
  1. Cek gambar terlebih dahulu (`extractClipboardImageFiles`).
  2. Jika tidak ada gambar dan `settings.scanTextPaste === true`, baca `const text = event.clipboardData?.getData('text/plain') ?? ''`.
  3. Abaikan jika `text.trim().length < 4`, Sensorin nonaktif, atau domain masuk whitelist.
  4. Jalankan `runDetectionRules({ fullText: text, words: [], qrDetections: [], scaleX: 1, scaleY: 1 }, settings.enabledCategories)`.
  5. Jika bersih → biarkan paste native browser berjalan normal tanpa `preventDefault()`.
  6. Jika sensitif → terapkan mode:
     - **`low`:** Biarkan paste berjalan + tampilkan `LowAlertToast` + catat ke Vault.
     - **`middle`:** `preventDefault()` + tampilkan modal konfirmasi teks (`TextConfirmModal.vue`) dengan pratinjau teks ber-highlight kuning/merah + tombol **Batalkan**, **Sensor & Kirim**, **Tetap Kirim**.
     - **`strict`:** `preventDefault()` + tampilkan modal blokir (`TextStrictBlockModal.vue`) tanpa tombol *Tetap Kirim* (opsional **Sensor & Kirim** jika `strictAllowAutoBlur === true`).

### 2.3 Re-Dispatch Teks yang Andal (`entrypoints/content/redispatch.ts`)
- **`<textarea>` & `<input>`:** Gunakan `el.setRangeText(textToInsert, start, end, 'end')` lalu kirim `InputEvent('input')` dan `Event('change')` agar state React/Vue langsung tersinkron.
- **`contenteditable` (Gemini, ChatGPT, Discord, WhatsApp Web, Notion):**
  1. Pulihkan fokus ke `editableHost` (`getDeepActiveElement()`).
  2. Kirim `ClipboardEvent('paste')` dengan `dt.setData('text/plain', textToInsert)`.
  3. Fallback `InputEvent('beforeinput', { inputType: 'insertFromPaste', data: textToInsert })` atau `document.execCommand('insertText', false, textToInsert)` bila editor tidak mengonsumsi `ClipboardEvent`.

### 2.4 Vault & Pengaturan (`src/shared/types.ts`, `src/vault/`, `entrypoints/options/`)
- Tambahkan `scanTextPaste: boolean` (default `true`) di `ExtensionSettingsSchema` serta toggle di `DetectionSettingsView.vue`.
- Perluas `DecryptedHistoryPayloadSchema` dengan `contentType: 'image' | 'text'` (default `'image'` untuk kompatibilitas mundur) dan `redactedTextPreview?: string` agar riwayat deteksi teks juga terenkripsi di **Zero-Knowledge Vault** dan bisa diperiksa di `DetailDrawer.vue`.

---

## 3. Batasan & Risiko yang Diperhatikan
- **Teks Sangat Besar (> 500 KB):** Batasi pemindaian teks clipboard hingga mis. `200.000` karakter pertama atau potong per baris agar UI browser tidak membeku saat pengguna menempelkan file log raksasa.
- **Privasi History Vault:** Jangan pernah menyimpan teks mentah tidak terenkripsi; gunakan jalur enkripsi hybrid `encryptHistoryEntry()` yang sudah ada di Phase 4.
