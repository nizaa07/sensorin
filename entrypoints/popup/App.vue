<script setup lang="ts">
import { computed } from 'vue';
import SensorinLogo from '@/src/components/SensorinLogo.vue';
import { useCurrentTab } from '@/src/composables/useCurrentTab';
import { useSettings } from '@/src/composables/useSettings';
import type { EnforcementMode } from '@/src/shared/types';

const { settings, stats, loading, patchSettings } = useSettings();
const { currentHostname, isWhitelisted, toggleWhitelist } = useCurrentTab(
  settings,
  patchSettings,
);

const modes: ReadonlyArray<{
  value: EnforcementMode;
  label: string;
  desc: string;
}> = [
  {
    value: 'strict',
    label: 'Strict',
    desc: 'Blokir keras setiap gambar yang memuat data sensitif tanpa opsi bypass mentah.',
  },
  {
    value: 'middle',
    label: 'Middle',
    desc: 'Tunda unggahan, tampilkan pratinjau temuan, dan tawarkan Sensor & Kirim 1-klik.',
  },
  {
    value: 'low',
    label: 'Low',
    desc: 'Biarkan unggahan berjalan dan tampilkan peringatan lokal bila ada data sensitif.',
  },
];

const activeModeDescription = computed(() => {
  return modes.find((m) => m.value === settings.value.mode)?.desc ?? '';
});

function openDashboard(): void {
  void chrome.runtime.openOptionsPage();
}
</script>

<template>
  <main class="w-[360px] bg-paper p-4 text-ink">
    <!-- Header + Master Toggle -->
    <header class="flex items-center justify-between gap-3 border-b border-rule pb-3">
      <div class="flex min-w-0 items-center gap-2.5">
        <SensorinLogo :size="26" />
        <div class="min-w-0">
          <h1 class="font-display text-lg font-semibold leading-none text-ink">
            Sensorin
          </h1>
          <p class="mt-0.5 text-xs text-muted">
            {{ settings.enabled ? 'Pemindaian lokal aktif' : 'Pemindaian dijeda' }}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        :aria-checked="settings.enabled"
        :disabled="loading"
        aria-label="Aktifkan atau jeda Sensorin"
        class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill border transition-colors duration-150 disabled:opacity-50"
        :class="
          settings.enabled
            ? 'border-accent-edge bg-accent'
            : 'border-rule-2 bg-paper-3'
        "
        @click="patchSettings({ enabled: !settings.enabled })"
      >
        <span
          class="inline-block h-4 w-4 rounded-pill bg-paper shadow-card transition-transform duration-150"
          :class="settings.enabled ? 'translate-x-5' : 'translate-x-1'"
        />
      </button>
    </header>

    <!-- 3-Way Enforcement Mode Switcher -->
    <section class="mt-3.5 border-b border-rule pb-3.5">
      <p class="font-display text-sm font-medium text-muted">
        Mode penegakan
      </p>
      <div
        role="radiogroup"
        aria-label="Pilih mode penegakan Sensorin"
        class="mt-2 grid grid-cols-3 gap-1 rounded-input border border-rule-2 bg-paper-3 p-1"
      >
        <button
          v-for="item in modes"
          :key="item.value"
          type="button"
          role="radio"
          :aria-checked="settings.mode === item.value"
          :disabled="loading"
          class="min-h-[34px] rounded-[4px] px-2 font-display text-sm font-medium transition-colors duration-150"
          :class="
            settings.mode === item.value
              ? 'bg-paper text-accent shadow-card'
              : 'text-ink-2 hover:text-ink'
          "
          @click="patchSettings({ mode: item.value })"
        >
          {{ item.label }}
        </button>
      </div>
      <p class="mt-2 text-xs leading-relaxed text-ink-2">
        {{ activeModeDescription }}
      </p>
    </section>

    <!-- Compact Quick Scan Toggles -->
    <section class="mt-3 border-b border-rule pb-3">
      <p class="font-display text-xs font-medium text-muted">
        Opsi pemindaian cepat
      </p>
      <div class="mt-2 grid grid-cols-3 gap-1.5">
        <label
          class="flex cursor-pointer items-center justify-between gap-1.5 rounded-input border border-rule bg-paper-2 px-2 py-2 text-[11px]"
        >
          <span class="flex min-w-0 items-center gap-1 font-medium text-ink">
            <svg class="h-3.5 w-3.5 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
              <rect x="8" y="2" width="8" height="4" rx="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            </svg>
            <span class="truncate">Teks</span>
          </span>
          <input
            type="checkbox"
            :checked="settings.scanTextPaste"
            :disabled="loading"
            class="h-3.5 w-3.5 shrink-0 accent-accent"
            @change="patchSettings({ scanTextPaste: !settings.scanTextPaste })"
          />
        </label>

        <label
          class="flex cursor-pointer items-center justify-between gap-1.5 rounded-input border border-rule bg-paper-2 px-2 py-2 text-[11px]"
        >
          <span class="flex min-w-0 items-center gap-1 font-medium text-ink">
            <svg class="h-3.5 w-3.5 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
              <path d="M4 7V5a2 2 0 0 1 2-2h2M16 3h2a2 2 0 0 1 2 2v2M20 17v2a2 2 0 0 1-2 2h-2M8 21H6a2 2 0 0 1-2-2v-2" stroke-linecap="round" />
              <circle cx="12" cy="11" r="2.2" />
            </svg>
            <span class="truncate">Selfie KTP</span>
          </span>
          <input
            type="checkbox"
            :checked="settings.detectSelfieKtp"
            :disabled="loading"
            class="h-3.5 w-3.5 shrink-0 accent-accent"
            @change="patchSettings({ detectSelfieKtp: !settings.detectSelfieKtp })"
          />
        </label>

        <label
          class="flex cursor-pointer items-center justify-between gap-1.5 rounded-input border border-rule bg-paper-2 px-2 py-2 text-[11px]"
        >
          <span class="flex min-w-0 items-center gap-1 font-medium text-ink">
            <svg class="h-3.5 w-3.5 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8" stroke-linecap="round" />
              <path d="M2 2l20 20" stroke-linecap="round" />
            </svg>
            <span class="truncate">Blur Wajah</span>
          </span>
          <input
            type="checkbox"
            :checked="settings.autoBlurFaces"
            :disabled="loading"
            class="h-3.5 w-3.5 shrink-0 accent-accent"
            @change="patchSettings({ autoBlurFaces: !settings.autoBlurFaces })"
          />
        </label>
      </div>
    </section>

    <!-- Current Domain & 1-Click Whitelist -->
    <section class="mt-3.5 border-b border-rule pb-3.5">
      <p class="font-display text-sm font-medium text-muted">
        Situs aktif
      </p>
      <div class="mt-1.5 flex items-center justify-between gap-2">
        <span
          class="min-w-0 flex-1 truncate rounded-input border border-rule bg-paper-2 px-2.5 py-1.5 font-mono text-xs text-ink"
        >
          {{ currentHostname ?? 'Halaman sistem browser' }}
        </span>
        <button
          type="button"
          class="key shrink-0"
          :disabled="!currentHostname || loading"
          @click="toggleWhitelist"
        >
          {{ isWhitelisted ? 'Hapus whitelist' : 'Whitelist situs ini' }}
        </button>
      </div>
    </section>

    <!-- Real Tabular Stat Highlight Cards + Open Dashboard -->
    <section class="mt-3.5">
      <div class="grid grid-cols-2 gap-2.5">
        <div class="rounded-input border border-danger/30 bg-danger-wash p-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-medium text-danger">
              Diblokir
            </span>
            <svg
              class="h-4 w-4 shrink-0 text-danger"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="m15 9-6 6m0-6 6 6" stroke-linecap="round" />
            </svg>
          </div>
          <p class="mt-1.5 font-display text-2xl font-semibold leading-none tabular-nums text-ink">
            {{ stats.totalBlocked }}
          </p>
        </div>

        <div class="rounded-input border border-accent/30 bg-accent-wash p-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-medium text-accent">
              Disensor
            </span>
            <svg
              class="h-4 w-4 shrink-0 text-accent"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" stroke-linecap="round" />
              <path d="M1 1l22 22" stroke-linecap="round" />
            </svg>
          </div>
          <p class="mt-1.5 font-display text-2xl font-semibold leading-none tabular-nums text-ink">
            {{ stats.totalRedacted }}
          </p>
        </div>
      </div>

      <button
        type="button"
        class="key key--primary mt-3.5 inline-flex w-full items-center justify-center gap-2"
        @click="openDashboard"
      >
        <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
        <span>Buka Dashboard &amp; Riwayat</span>
      </button>
    </section>
  </main>
</template>
