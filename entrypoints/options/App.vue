<script setup lang="ts">
import { onMounted, ref } from 'vue';
import SensorinLogo from '@/src/components/SensorinLogo.vue';
import { useSettings } from '@/src/composables/useSettings';
import { useVault } from '@/src/composables/useVault';
import DetectionSettingsView from './views/DetectionSettingsView.vue';
import HistoryVaultView from './views/HistoryVaultView.vue';
import HowItWorksView from './views/HowItWorksView.vue';
import RiskGuideView from './views/RiskGuideView.vue';
import VaultSecurityView from './views/VaultSecurityView.vue';

type TabId = 'settings' | 'vault' | 'security' | 'risk' | 'how';

const activeTab = ref<TabId>('settings');
const { settings, stats, loading, patchSettings } = useSettings();
const vault = useVault(() => settings.value.vaultAutoLockMinutes);

const tabs: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'settings', label: 'Pengaturan Mode & Deteksi' },
  { id: 'vault', label: 'Riwayat Deteksi' },
  { id: 'security', label: 'Keamanan & Sandi' },
  { id: 'risk', label: 'Panduan Risiko' },
  { id: 'how', label: 'Cara Kerja' },
];

function selectTab(tab: TabId): void {
  activeTab.value = tab;
  window.location.hash = tab;
  vault.touchActivity();
}

onMounted(() => {
  const hash = window.location.hash.replace('#', '') as TabId;
  if (
    hash === 'settings' ||
    hash === 'vault' ||
    hash === 'security' ||
    hash === 'risk' ||
    hash === 'how'
  ) {
    activeTab.value = hash;
  }
});
</script>

<template>
  <div class="min-h-screen bg-paper-2 px-4 py-6 text-ink sm:px-6 lg:px-8">
    <div
      class="mx-auto grid max-w-[1120px] grid-cols-1 gap-6 lg:grid-cols-[230px_minmax(0,1fr)]"
    >
      <!-- Navigation Rail -->
      <aside class="flex flex-col gap-5">
        <div class="flex items-center gap-2.5 border-b border-rule pb-4">
          <SensorinLogo :size="28" />
          <div class="min-w-0">
            <h1 class="font-display text-xl font-semibold leading-none text-ink">
              Sensorin
            </h1>
            <p class="mt-1 text-xs text-muted">
              Data Lost Prevention
            </p>
          </div>
        </div>

        <nav aria-label="Navigasi Dashboard" class="flex flex-wrap gap-1.5 lg:flex-col">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="flex min-h-[38px] items-center gap-2.5 rounded-input px-3 py-2 text-left font-display text-sm font-medium transition-colors duration-150"
            :class="
              activeTab === tab.id
                ? 'bg-paper text-accent shadow-card border border-rule'
                : 'text-ink-2 hover:bg-paper-3 hover:text-ink border border-transparent'
            "
            @click="selectTab(tab.id)"
          >
            <svg
              v-if="tab.id === 'settings'"
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <svg
              v-else-if="tab.id === 'vault'"
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M7 10h10M7 14h6" stroke-linecap="round" />
            </svg>
            <svg
              v-else-if="tab.id === 'security'"
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <svg
              v-else-if="tab.id === 'risk'"
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 16v-4m0-4h.01" stroke-linecap="round" />
            </svg>
            <svg
              v-else
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5m0 3.5h.01" stroke-linecap="round" />
            </svg>
            <span>{{ tab.label }}</span>
          </button>
        </nav>

        <!-- Real Summary Highlight Cards -->
        <div class="border-t border-rule pt-4">
          <p class="font-display text-xs font-medium text-muted">
            Ringkasan lokal
          </p>
          <div class="mt-2.5 space-y-2">
            <div
              class="flex items-center justify-between rounded-input border border-danger/30 bg-danger-wash px-3 py-2.5"
            >
              <div class="flex items-center gap-2">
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
                <span class="font-display text-xs font-medium text-danger">
                  Diblokir
                </span>
              </div>
              <span class="font-display text-lg font-semibold tabular-nums text-ink">
                {{ stats.totalBlocked }}
              </span>
            </div>

            <div
              class="flex items-center justify-between rounded-input border border-accent/30 bg-accent-wash px-3 py-2.5"
            >
              <div class="flex items-center gap-2">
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
                <span class="font-display text-xs font-medium text-accent">
                  Disensor
                </span>
              </div>
              <span class="font-display text-lg font-semibold tabular-nums text-ink">
                {{ stats.totalRedacted }}
              </span>
            </div>

            <div
              class="flex items-center justify-between rounded-input border border-warning/40 bg-warning-wash px-3 py-2.5"
            >
              <div class="flex items-center gap-2">
                <svg
                  class="h-4 w-4 shrink-0 text-warning"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path d="M12 9v4m0 4h.01" stroke-linecap="round" />
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke-linejoin="round" />
                </svg>
                <span class="font-display text-xs font-medium text-warning">
                  Dilewati
                </span>
              </div>
              <span class="font-display text-lg font-semibold tabular-nums text-ink">
                {{ stats.totalBypassed }}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <!-- Main Workspace Panel -->
      <main class="cut min-w-0 bg-paper p-6">
        <DetectionSettingsView
          v-if="activeTab === 'settings'"
          :settings="settings"
          :loading="loading"
          :on-patch="patchSettings"
        />
        <HistoryVaultView
          v-else-if="activeTab === 'vault'"
          :vault="vault"
        />
        <VaultSecurityView
          v-else-if="activeTab === 'security'"
          :settings="settings"
          :vault="vault"
          :on-patch="patchSettings"
        />
        <RiskGuideView v-else-if="activeTab === 'risk'" />
        <HowItWorksView v-else-if="activeTab === 'how'" />
      </main>
    </div>
  </div>
</template>
