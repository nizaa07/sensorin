<script setup lang="ts">
import { ref } from 'vue';
import type {
  DetectionCategory,
  EnforcementMode,
  ExtensionSettings,
} from '@/src/shared/types';

const props = defineProps<{
  settings: ExtensionSettings;
  loading: boolean;
  onPatch: (patch: Partial<ExtensionSettings>) => Promise<void>;
}>();

const domainInput = ref('');
const domainError = ref<string | null>(null);

const modes: ReadonlyArray<{
  value: EnforcementMode;
  label: string;
  desc: string;
}> = [
  {
    value: 'strict',
    label: 'Strict (Blokir Keras)',
    desc: 'Memblokir unggahan gambar yang mengandung data sensitif tanpa opsi bypass mentah.',
  },
  {
    value: 'middle',
    label: 'Middle (Konfirmasi)',
    desc: 'Menunda unggahan, menampilkan bounding box temuan, dan menawarkan Sensor & Kirim 1-klik.',
  },
  {
    value: 'low',
    label: 'Low (Pasif)',
    desc: 'Mengizinkan unggahan berjalan dan menampilkan toast peringatan lokal bila terdeteksi.',
  },
];

const categories: ReadonlyArray<{
  key: keyof ExtensionSettings['enabledCategories'];
  label: string;
  desc: string;
}> = [
  {
    key: 'id_pii',
    label: 'Identitas Indonesia (NIK, KK, NPWP, Passport MRZ)',
    desc: 'Validasi struktur NIK 16 digit, konteks Kartu Keluarga, NPWP 15/16 digit, dan check-digit ICAO MRZ.',
  },
  {
    key: 'financial',
    label: 'Finansial (Kartu Kredit/Debit, OTP/PIN, Seed Phrase)',
    desc: 'Validasi Luhn kartu pembayaran, deteksi OTP/PIN kontekstual, dan frasa pemulihan BIP-39 12/24 kata.',
  },
  {
    key: 'credential',
    label: 'Kredensial Developer (API Key, JWT, Private Key, .env)',
    desc: 'Token AWS, OpenAI, GitHub, Google, Stripe, Midtrans, Xendit, URI basis data, dan rahasia entropi tinggi.',
  },
  {
    key: 'qr_code',
    label: 'QR & Barcode Sensitif (2FA otpauth, Login Sesi, Boarding Pass)',
    desc: 'Memindai QR, PDF417, dan Aztec secara lokal untuk tautan 2FA dan sesi login aktif.',
  },
];

async function toggleCategory(
  key: Exclude<DetectionCategory, 'custom'>,
): Promise<void> {
  await props.onPatch({
    enabledCategories: {
      ...props.settings.enabledCategories,
      [key]: !props.settings.enabledCategories[key],
    },
  });
}

async function addDomain(): Promise<void> {
  domainError.value = null;
  const raw = domainInput.value.trim().toLowerCase();
  if (!raw) {
    domainError.value = 'Masukkan nama domain terlebih dahulu.';
    return;
  }

  let cleaned = raw;
  try {
    if (raw.includes('://')) {
      cleaned = new URL(raw).hostname.toLowerCase();
    }
  } catch {
    domainError.value = 'Format domain tidak valid.';
    return;
  }

  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned) && cleaned !== 'localhost') {
    domainError.value = 'Contoh format yang benar: github.com atau app.example.com';
    return;
  }

  if (props.settings.whitelistedDomains.includes(cleaned)) {
    domainError.value = 'Domain ini sudah terdaftar di whitelist.';
    return;
  }

  await props.onPatch({
    whitelistedDomains: [...props.settings.whitelistedDomains, cleaned],
  });
  domainInput.value = '';
}

async function removeDomain(domain: string): Promise<void> {
  await props.onPatch({
    whitelistedDomains: props.settings.whitelistedDomains.filter(
      (d) => d !== domain,
    ),
  });
}
</script>

<template>
  <div class="space-y-8">
    <header class="border-b border-rule pb-4">
      <h2 class="font-display text-xl font-semibold text-ink">
        Pengaturan Mode &amp; Deteksi
      </h2>
      <p class="mt-1 text-sm text-ink-2">
        Seluruh pemindaian OCR, QR, dan penyensoran berjalan lokal di browser tanpa mengirim gambar ke server eksternal.
      </p>
    </header>

    <!-- Skeleton Loading State -->
    <div v-if="loading" class="space-y-4">
      <div class="h-12 w-full rounded-input bg-paper-3" />
      <div class="h-32 w-full rounded-input bg-paper-3" />
    </div>

    <template v-else>
      <!-- Mode Penegakan -->
      <section class="space-y-3 border-b border-rule pb-6">
        <h3 class="font-display text-lg font-medium text-ink">
          Mode penegakan
        </h3>

        <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            v-for="mode in modes"
            :key="mode.value"
            type="button"
            class="flex flex-col items-start rounded-input border p-4 text-left transition-colors duration-150"
            :class="
              settings.mode === mode.value
                ? 'border-accent bg-accent-wash'
                : 'border-rule bg-paper hover:border-rule-2'
            "
            @click="onPatch({ mode: mode.value })"
          >
            <div class="flex items-center gap-2">
              <svg
                v-if="mode.value === 'strict'"
                class="h-4 w-4 shrink-0"
                :class="settings.mode === mode.value ? 'text-accent' : 'text-danger'"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                <path d="m15 9-6 6m0-6 6 6" stroke-linecap="round" />
              </svg>
              <svg
                v-else-if="mode.value === 'middle'"
                class="h-4 w-4 shrink-0"
                :class="settings.mode === mode.value ? 'text-accent' : 'text-warning'"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <path d="M12 9v4m0 4h.01" stroke-linecap="round" />
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke-linejoin="round" />
              </svg>
              <svg
                v-else
                class="h-4 w-4 shrink-0"
                :class="settings.mode === mode.value ? 'text-accent' : 'text-muted'"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4m0 4h.01" stroke-linecap="round" />
              </svg>
              <span
                class="font-display text-sm font-semibold"
                :class="settings.mode === mode.value ? 'text-accent' : 'text-ink'"
              >
                {{ mode.label }}
              </span>
            </div>
            <span class="mt-1.5 text-xs leading-relaxed text-ink-2">
              {{ mode.desc }}
            </span>
          </button>
        </div>

        <label
          v-if="settings.mode === 'strict'"
          class="flex cursor-pointer items-center gap-3 rounded-input border border-rule bg-paper-2 px-4 py-3 text-sm"
        >
          <input
            type="checkbox"
            :checked="settings.strictAllowAutoBlur"
            class="h-4 w-4 accent-accent"
            @change="
              onPatch({ strictAllowAutoBlur: !settings.strictAllowAutoBlur })
            "
          />
          <span class="text-ink">
            Izinkan <strong class="font-medium">Sensor &amp; Kirim</strong> sebagai jalan keluar aman pada Mode Strict
          </span>
        </label>

        <label
          class="flex cursor-pointer items-center justify-between gap-4 rounded-input border border-rule bg-paper-2 px-4 py-3 text-sm"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-input border border-rule bg-paper text-accent">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <rect x="8" y="2" width="8" height="4" rx="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <path d="M9 12h6M9 16h4" stroke-linecap="round" />
              </svg>
            </div>
            <span class="text-ink">
              Pindai <strong class="font-medium">teks yang di-paste</strong> (NIK, JSON, Bearer token, API key, dan <code class="font-mono text-xs">.env</code>) secara instan
            </span>
          </div>
          <input
            type="checkbox"
            :checked="settings.scanTextPaste"
            class="h-4 w-4 shrink-0 accent-accent"
            @change="onPatch({ scanTextPaste: !settings.scanTextPaste })"
          />
        </label>

        <label
          class="flex cursor-pointer items-center justify-between gap-4 rounded-input border border-rule bg-paper-2 px-4 py-3 text-sm"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-input border border-rule bg-paper text-accent">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <path d="M4 7V5a2 2 0 0 1 2-2h2M16 3h2a2 2 0 0 1 2 2v2M20 17v2a2 2 0 0 1-2 2h-2M8 21H6a2 2 0 0 1-2-2v-2" stroke-linecap="round" />
                <circle cx="12" cy="10" r="2.5" />
                <path d="M8.5 16.5a4 4 0 0 1 7 0" stroke-linecap="round" />
              </svg>
            </div>
            <span class="text-ink">
              Deteksi <strong class="font-medium">Selfie dengan KTP (e-KYC)</strong> &amp; pulihkan KTP terbalik (180°/90°/270°)
            </span>
          </div>
          <input
            type="checkbox"
            :checked="settings.detectSelfieKtp"
            class="h-4 w-4 shrink-0 accent-accent"
            @change="onPatch({ detectSelfieKtp: !settings.detectSelfieKtp })"
          />
        </label>

        <label
          class="flex cursor-pointer items-center justify-between gap-4 rounded-input border border-rule bg-paper-2 px-4 py-3 text-sm"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-input border border-rule bg-paper text-accent">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" stroke-linecap="round" />
                <path d="M2 2l20 20" stroke-linecap="round" />
              </svg>
            </div>
            <span class="text-ink">
              Ikut sensor <strong class="font-medium">seluruh wajah terdeteksi</strong> saat menekan tombol <strong class="font-medium">Sensor &amp; Kirim</strong>
            </span>
          </div>
          <input
            type="checkbox"
            :checked="settings.autoBlurFaces"
            class="h-4 w-4 shrink-0 accent-accent"
            @change="onPatch({ autoBlurFaces: !settings.autoBlurFaces })"
          />
        </label>
      </section>

      <!-- Kategori Deteksi -->
      <section class="space-y-3 border-b border-rule pb-6">
        <h3 class="font-display text-lg font-medium text-ink">
          Kategori deteksi aktif
        </h3>
        <div class="divide-y divide-rule border-y border-rule">
          <label
            v-for="cat in categories"
            :key="cat.key"
            class="flex cursor-pointer items-start justify-between gap-4 py-3.5"
          >
            <div class="flex min-w-0 items-start gap-3">
              <div
                class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-input border border-rule bg-paper-2 text-accent"
              >
                <svg v-if="cat.key === 'id_pii'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="9" cy="12" r="2" />
                  <path d="M14 10h4M14 14h3" stroke-linecap="round" />
                </svg>
                <svg v-else-if="cat.key === 'financial'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
                <svg v-else-if="cat.key === 'credential'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <circle cx="8" cy="15" r="4" />
                  <path d="M11 12 20 3m-3 3 2 2" stroke-linecap="round" />
                </svg>
                <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <path d="M14 14h3v3h-3zm4 4h3v3h-3z" />
                </svg>
              </div>
              <div class="min-w-0">
                <p class="font-display text-sm font-medium text-ink">
                  {{ cat.label }}
                </p>
                <p class="mt-0.5 text-xs text-ink-2">
                  {{ cat.desc }}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              :checked="settings.enabledCategories[cat.key]"
              class="mt-1 h-4 w-4 shrink-0 accent-accent"
              @change="
                toggleCategory(
                  cat.key as Exclude<DetectionCategory, 'custom'>,
                )
              "
            />
          </label>
        </div>
      </section>

      <!-- Whitelisted Domains -->
      <section class="space-y-3">
        <h3 class="font-display text-lg font-medium text-ink">
          Domain whitelist
        </h3>
        <p class="text-xs text-ink-2">
          Situs dalam daftar ini dilewati dari pemindaian otomatis.
        </p>

        <form class="flex flex-wrap gap-2" @submit.prevent="addDomain">
          <input
            v-model="domainInput"
            type="text"
            placeholder="contoh: internal.perusahaan.co.id"
            class="min-h-[38px] min-w-[240px] flex-1 rounded-input border border-rule-2 bg-paper px-3 font-mono text-sm text-ink placeholder:text-muted"
          />
          <button type="submit" class="key key--primary">
            Tambah domain
          </button>
        </form>

        <p v-if="domainError" class="text-xs text-danger">
          {{ domainError }}
        </p>

        <div
          v-if="settings.whitelistedDomains.length === 0"
          class="rounded-input border border-rule bg-paper-2 px-4 py-4 text-sm text-muted"
        >
          Belum ada domain yang di-whitelist.
        </div>

        <ul
          v-else
          class="divide-y divide-rule rounded-input border border-rule"
        >
          <li
            v-for="domain in settings.whitelistedDomains"
            :key="domain"
            class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
          >
            <span class="font-mono text-ink">{{ domain }}</span>
            <button
              type="button"
              class="text-xs font-medium text-danger hover:underline"
              @click="removeDomain(domain)"
            >
              Hapus
            </button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
