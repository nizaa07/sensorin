<script setup lang="ts">
import { computed, ref } from 'vue';
import type { EnforcementMode } from '@/src/shared/types';

type StepId = 1 | 2 | 3 | 4;
type ScenarioId = 'ktp_selfie' | 'text_paste' | 'debit_card';

const activeStep = ref<StepId>(1);
const activeScenario = ref<ScenarioId>('ktp_selfie');
const simMode = ref<EnforcementMode>('middle');

const steps: ReadonlyArray<{
  id: StepId;
  shortTitle: string;
  title: string;
  subtitle: string;
  bullets: readonly string[];
  badge: string;
}> = [
  {
    id: 1,
    shortTitle: 'Tangkap Input',
    title: '1. Intersepsi Sebelum Data Terkirim',
    subtitle: 'Menahan sementara gambar atau teks saat Anda melakukan Paste, Drag & Drop, atau Upload.',
    bullets: [
      'Bekerja di semua situs non-whitelist (ChatGPT, WhatsApp Web, GitHub, formulir web).',
      'Pada mode Middle & Strict, unggahan ditahan lokal terlebih dahulu sebelum menyentuh server tujuan.',
      'Pada mode Low, unggahan tetap berjalan sambil dipindai di latar belakang.',
    ],
    badge: 'Content Script',
  },
  {
    id: 2,
    shortTitle: 'Pindai Lokal',
    title: '2. Pemrosesan AI 100% di Perangkat (Offscreen WASM)',
    subtitle: 'Seluruh mesin OCR, QR, dan deteksi wajah berjalan di browser Anda tanpa koneksi internet.',
    bullets: [
      'PaddleOCR ONNX membaca teks pada screenshot, foto KTP, maupun kartu debit/kredit.',
      'UltraFace ONNX mendeteksi wajah (termasuk selfie e-KYC) dan otomatis memutar KTP yang terbalik 180°/90°.',
      'ZXing WASM membaca QR 2FA, login sesi, dan barcode sensitif dalam hitungan milidetik.',
    ],
    badge: 'Zero Network',
  },
  {
    id: 3,
    shortTitle: 'Validasi Aturan',
    title: '3. Validasi Cerdas & Klasifikasi Risiko',
    subtitle: 'Bukan sekadar menebak angka—Sensorin memvalidasi struktur data untuk menekan false positive.',
    bullets: [
      'NIK 16 digit dicek struktur tanggal lahir & kode wilayah; kartu bank dicek algoritma Luhn.',
      'Kredensial developer (JWT, Bearer, AWS, OpenAI, .env) dicek prefix & tingkat entropinya.',
      'Setiap temuan diberi tingkat risiko (High / Medium / Low) beserta koordinat kotak (Bounding Box).',
    ],
    badge: 'Rule Engine',
  },
  {
    id: 4,
    shortTitle: 'Sensor & Vault',
    title: '4. Tindakan Pengamanan & Riwayat Terenkripsi',
    subtitle: 'Anda memegang kendali penuh: blokir, sensor otomatis 1-klik, atau simpan bukti terenkripsi.',
    bullets: [
      'Tombol Sensor & Kirim menutup area sensitif (+ wajah jika aktif) dengan blok gelap permanen.',
      'File hasil sensor dibuat baru secara lokal tanpa metadata EXIF sebelum dikirim ke situs tujuan.',
      'Riwayat & screenshot mentah dienkripsi (RSA-OAEP + AES-GCM) dan hanya bisa dibuka dengan Master Password.',
    ],
    badge: 'Zero-Knowledge',
  },
];

const scenarios: ReadonlyArray<{
  id: ScenarioId;
  label: string;
  inputLabel: string;
  engineLabel: string;
  findingLabel: string;
  findingRisk: 'high' | 'medium';
  redactResult: string;
}> = [
  {
    id: 'ktp_selfie',
    label: 'Selfie + KTP Terbalik',
    inputLabel: 'Foto Selfie KTP (180°)',
    engineLabel: 'UltraFace + Putar 180° + OCR',
    findingLabel: 'Selfie KTP & NIK 3273********0002',
    findingRisk: 'high',
    redactResult: 'Wajah & NIK disensor hitam permanen',
  },
  {
    id: 'text_paste',
    label: 'Paste JSON / Bearer',
    inputLabel: 'Ctrl+V Teks Konfigurasi',
    engineLabel: 'Rule Engine Instan (<5ms)',
    findingLabel: 'Bearer Token & API Key',
    findingRisk: 'high',
    redactResult: 'Token diganti ***SENSORIN_REDACTED***',
  },
  {
    id: 'debit_card',
    label: 'Foto Kartu Debit / ATM',
    inputLabel: 'Foto Kartu Debit (16 Digit)',
    engineLabel: 'PaddleOCR + Validasi Luhn',
    findingLabel: 'Nomor Kartu 5221********5273',
    findingRisk: 'high',
    redactResult: 'Baris nomor kartu tertutup blok hitam permanen',
  },
];

const currentStep = computed(
  () => steps.find((s) => s.id === activeStep.value) ?? steps[0]!,
);

const currentScenario = computed(
  () => scenarios.find((s) => s.id === activeScenario.value) ?? scenarios[0]!,
);

const modeOutcome = computed(() => {
  if (simMode.value === 'strict') {
    return {
      title: 'Diblokir Keras (Mode Strict)',
      desc: 'Unggahan langsung dihentikan. Tidak ada tombol Kirim Mentah.',
      tone: 'danger',
    };
  }
  if (simMode.value === 'middle') {
    return {
      title: 'Modal Konfirmasi + Sensor & Kirim',
      desc: currentScenario.value.redactResult,
      tone: 'accent',
    };
  }
  return {
    title: 'Toast Peringatan Lokal (Mode Low)',
    desc: 'Unggahan tetap lewat, namun pengguna langsung mendapat notifikasi peringatan.',
    tone: 'warning',
  };
});
</script>

<template>
  <div class="space-y-8">
    <header class="border-b border-rule pb-4">
      <h2 class="font-display text-xl font-semibold text-ink">
        Cara Kerja Sensorin
      </h2>
      <p class="mt-1 text-sm text-ink-2">
        Klik tiap tahapan di bawah untuk melihat bagaimana Sensorin melindungi data Anda 100% secara lokal di browser.
      </p>
    </header>

    <!-- Interactive 4-Step Visual Pipeline -->
    <section class="space-y-4 border-b border-rule pb-7">
      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          v-for="step in steps"
          :key="step.id"
          type="button"
          class="group relative flex flex-col items-start rounded-input border p-3.5 text-left transition-all duration-150"
          :class="
            activeStep === step.id
              ? 'border-accent bg-accent-wash shadow-card'
              : 'border-rule bg-paper-2 hover:border-rule-2 hover:bg-paper'
          "
          @click="activeStep = step.id"
        >
          <div class="flex w-full items-center justify-between gap-2">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-input border transition-colors"
              :class="
                activeStep === step.id
                  ? 'border-accent-edge bg-accent text-paper'
                  : 'border-rule bg-paper text-accent'
              "
            >
              <!-- Step 1 Icon: Upload / Paste -->
              <svg v-if="step.id === 1" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M12 16V4m0 0-4 4m4-4 4 4" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" />
              </svg>
              <!-- Step 2 Icon: Local CPU / Scan -->
              <svg v-else-if="step.id === 2" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" />
                <path d="M9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3M20 9h3m-3 6h3" stroke-linecap="round" />
              </svg>
              <!-- Step 3 Icon: Rule / Shield Check -->
              <svg v-else-if="step.id === 3" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                <path d="m9 12 2 2 4-4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <!-- Step 4 Icon: Redact / Lock -->
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <span
              class="rounded-pill border px-2 py-0.5 font-mono text-[11px] font-medium"
              :class="
                activeStep === step.id
                  ? 'border-accent/30 bg-paper text-accent'
                  : 'border-rule bg-paper text-muted'
              "
            >
              0{{ step.id }}
            </span>
          </div>
          <p class="mt-2.5 font-display text-sm font-semibold text-ink">
            {{ step.shortTitle }}
          </p>
          <p class="mt-0.5 font-mono text-[11px] text-muted">
            {{ step.badge }}
          </p>
        </button>
      </div>

      <!-- Active Step Detail Card -->
      <div class="rounded-input border border-rule bg-paper-2 p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-display text-base font-semibold text-ink">
            {{ currentStep.title }}
          </h3>
          <span class="rounded-pill border border-accent/30 bg-accent-wash px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
            {{ currentStep.badge }}
          </span>
        </div>
        <p class="mt-1 text-sm text-ink-2">
          {{ currentStep.subtitle }}
        </p>
        <ul class="mt-3.5 space-y-2 border-t border-rule pt-3.5">
          <li
            v-for="(item, idx) in currentStep.bullets"
            :key="idx"
            class="flex items-start gap-2.5 text-sm text-ink-2"
          >
            <svg class="mt-0.5 h-4 w-4 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="m9 12 2 2 4-4" stroke-linecap="round" stroke-linejoin="round" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- Interactive Scenario Simulator -->
    <section class="space-y-4 border-b border-rule pb-7">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-display text-lg font-medium text-ink">
            Simulasi Alur Interaktif
          </h3>
          <p class="text-xs text-ink-2">
            Pilih contoh skenario dan mode penegakan untuk melihat respons Sensorin secara visual.
          </p>
        </div>

        <!-- Mode Mini-Switcher -->
        <div class="inline-flex rounded-input border border-rule-2 bg-paper-3 p-0.5">
          <button
            v-for="m in (['strict', 'middle', 'low'] as const)"
            :key="m"
            type="button"
            class="rounded-[4px] px-2.5 py-1 font-display text-xs font-medium capitalize transition-colors"
            :class="
              simMode === m
                ? 'bg-paper text-accent shadow-card'
                : 'text-ink-2 hover:text-ink'
            "
            @click="simMode = m"
          >
            {{ m }}
          </button>
        </div>
      </div>

      <!-- Scenario Selector Pills -->
      <div class="flex flex-wrap gap-2">
        <button
          v-for="sc in scenarios"
          :key="sc.id"
          type="button"
          class="inline-flex items-center gap-2 rounded-input border px-3 py-1.5 font-display text-xs font-medium transition-colors"
          :class="
            activeScenario === sc.id
              ? 'border-accent bg-accent text-paper'
              : 'border-rule bg-paper-2 text-ink-2 hover:text-ink'
          "
          @click="activeScenario = sc.id"
        >
          <svg v-if="sc.id === 'ktp_selfie'" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="12" cy="10" r="3" />
            <path d="M7 19a5 5 0 0 1 10 0" stroke-linecap="round" />
          </svg>
          <svg v-else-if="sc.id === 'text_paste'" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3" />
            <rect x="9" y="3" width="12" height="12" rx="2" />
          </svg>
          <svg v-else class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <path d="M14 2v6h6" />
          </svg>
          <span>{{ sc.label }}</span>
        </button>
      </div>

      <!-- Visual Flow Diagram -->
      <div class="grid grid-cols-1 items-stretch gap-3 md:grid-cols-4">
        <!-- Node 1: Input -->
        <div class="flex flex-col justify-between rounded-input border border-rule bg-paper-2 p-3.5">
          <div class="flex items-center gap-2 text-muted">
            <svg class="h-4 w-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M12 16V4m0 0-4 4m4-4 4 4" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" />
            </svg>
            <span class="font-mono text-[11px] uppercase">1. Input</span>
          </div>
          <p class="mt-2 font-display text-sm font-semibold text-ink">
            {{ currentScenario.inputLabel }}
          </p>
        </div>

        <!-- Node 2: Local Engine -->
        <div class="flex flex-col justify-between rounded-input border border-rule bg-paper-2 p-3.5">
          <div class="flex items-center gap-2 text-muted">
            <svg class="h-4 w-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" stroke-linecap="round" />
            </svg>
            <span class="font-mono text-[11px] uppercase">2. Mesin Lokal</span>
          </div>
          <p class="mt-2 font-display text-sm font-semibold text-ink">
            {{ currentScenario.engineLabel }}
          </p>
        </div>

        <!-- Node 3: Finding -->
        <div class="flex flex-col justify-between rounded-input border border-warning bg-warning-wash p-3.5">
          <div class="flex items-center gap-2 text-warning">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M12 9v4m0 4h.01" stroke-linecap="round" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke-linejoin="round" />
            </svg>
            <span class="font-mono text-[11px] uppercase">3. Temuan ({{ currentScenario.findingRisk }})</span>
          </div>
          <p class="mt-2 font-display text-sm font-semibold text-ink">
            {{ currentScenario.findingLabel }}
          </p>
        </div>

        <!-- Node 4: Action Outcome -->
        <div
          class="flex flex-col justify-between rounded-input border p-3.5"
          :class="
            modeOutcome.tone === 'danger'
              ? 'border-danger bg-danger-wash'
              : modeOutcome.tone === 'accent'
                ? 'border-accent bg-accent-wash'
                : 'border-warning bg-warning-wash'
          "
        >
          <div
            class="flex items-center gap-2"
            :class="
              modeOutcome.tone === 'danger'
                ? 'text-danger'
                : modeOutcome.tone === 'accent'
                  ? 'text-accent'
                  : 'text-warning'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            </svg>
            <span class="font-mono text-[11px] uppercase">4. Keputusan</span>
          </div>
          <div class="mt-2">
            <p class="font-display text-sm font-semibold text-ink">
              {{ modeOutcome.title }}
            </p>
            <p class="mt-0.5 text-xs text-ink-2">
              {{ modeOutcome.desc }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- 3 Security Pillars with Icons -->
    <section class="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div class="rounded-input border border-rule bg-paper-2 p-4">
        <div class="flex h-9 w-9 items-center justify-center rounded-input border border-rule bg-paper text-safe">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          </svg>
        </div>
        <h4 class="mt-3 font-display text-sm font-semibold text-ink">
          100% Offline di Browser
        </h4>
        <p class="mt-1 text-xs leading-relaxed text-ink-2">
          Model AI, kamus bahasa, dan WASM dibundel di dalam ekstensi. Nol pengiriman gambar ke server luar.
        </p>
      </div>

      <div class="rounded-input border border-rule bg-paper-2 p-4">
        <div class="flex h-9 w-9 items-center justify-center rounded-input border border-rule bg-paper text-accent">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="m12 2 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5M3 17l9 5 9-5" />
          </svg>
        </div>
        <h4 class="mt-3 font-display text-sm font-semibold text-ink">
          Isolasi Shadow DOM &amp; Offscreen
        </h4>
        <p class="mt-1 text-xs leading-relaxed text-ink-2">
          Peringatan popup terisolasi dari CSS halaman web, sementara pemindaian berat berjalan aman di Offscreen Document.
        </p>
      </div>

      <div class="rounded-input border border-rule bg-paper-2 p-4">
        <div class="flex h-9 w-9 items-center justify-center rounded-input border border-rule bg-paper text-accent">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h4 class="mt-3 font-display text-sm font-semibold text-ink">
          Vault Zero-Knowledge
        </h4>
        <p class="mt-1 text-xs leading-relaxed text-ink-2">
          Riwayat deteksi dan screenshot mentah dienkripsi dengan RSA-OAEP + AES-GCM sebelum disimpan ke IndexedDB.
        </p>
      </div>
    </section>
  </div>
</template>
