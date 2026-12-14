<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSettings } from '@/src/composables/useSettings';
import type { useVault } from '@/src/composables/useVault';
import type { EnforcementAction, EnforcementMode } from '@/src/shared/types';
import type { DecryptedHistoryEntry } from '@/src/vault/types';
import DetailDrawer from './components/DetailDrawer.vue';
import VaultLockScreen from './components/VaultLockScreen.vue';
import VaultSetupForm from './components/VaultSetupForm.vue';

const props = defineProps<{
  vault: ReturnType<typeof useVault>;
}>();

const { stats } = useSettings();
const totalStatsCount = computed(
  () =>
    stats.value.totalBlocked +
    stats.value.totalRedacted +
    stats.value.totalBypassed +
    stats.value.totalNotified,
);

const filterMode = ref<'all' | EnforcementMode>('all');
const filterAction = ref<'all' | EnforcementAction>('all');
const filterDate = ref<'all' | 'today' | '7d'>('all');
const selectedEntry = ref<DecryptedHistoryEntry | null>(null);
const confirmClearAll = ref(false);

const formattedCountdown = computed(() => {
  const sec = props.vault.remainingSeconds.value;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
});

const filteredEntries = computed(() => {
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  return props.vault.entries.value.filter((entry) => {
    if (
      filterMode.value !== 'all' &&
      entry.payload.mode !== filterMode.value
    ) {
      return false;
    }
    if (
      filterAction.value !== 'all' &&
      entry.payload.actionTaken !== filterAction.value
    ) {
      return false;
    }
    if (filterDate.value === 'today' && entry.createdAt < startOfToday.getTime()) {
      return false;
    }
    if (filterDate.value === '7d' && entry.createdAt < now - 7 * 86_400_000) {
      return false;
    }
    return true;
  });
});

function actionLabel(action: EnforcementAction): string {
  switch (action) {
    case 'blocked':
      return 'Diblokir';
    case 'redacted':
      return 'Disensor';
    case 'bypassed':
      return 'Dilewati';
    case 'notified':
      return 'Diperingatkan';
  }
}

function openDetail(entry: DecryptedHistoryEntry): void {
  props.vault.touchActivity();
  selectedEntry.value = entry;
}

async function handleClearAll(): Promise<void> {
  await props.vault.clearHistory();
  confirmClearAll.value = false;
  selectedEntry.value = null;
}
</script>

<template>
  <div class="space-y-6">
    <header class="border-b border-rule pb-4">
      <h2 class="font-display text-xl font-semibold text-ink">
        History Vault
      </h2>
      <p class="mt-1 text-sm text-ink-2">
        Riwayat deteksi dan screenshot mentah disimpan terenkripsi lokal di IndexedDB.
      </p>
    </header>

    <!-- Loading Vault Status -->
    <div v-if="vault.status.value === 'loading'" class="space-y-3 py-6">
      <div class="h-10 w-64 rounded-input bg-paper-3" />
      <div class="h-40 w-full rounded-input bg-paper-3" />
    </div>

    <!-- State A: Not Initialized -->
    <VaultSetupForm
      v-else-if="vault.status.value === 'uninitialized'"
      :on-setup="vault.setupVault"
    />

    <!-- State B: Locked -->
    <VaultLockScreen
      v-else-if="vault.status.value === 'locked'"
      :on-unlock="vault.unlock"
      :on-reset-vault="vault.resetAllVault"
    />

    <!-- State C: Unlocked -->
    <div v-else class="space-y-5">
      <!-- Top Control Bar -->
      <div
        class="flex flex-wrap items-center justify-between gap-3 rounded-input border border-rule bg-paper-2 px-4 py-3"
      >
        <div class="flex items-center gap-3 text-sm">
          <span class="font-display font-medium text-safe">
            Vault terbuka
          </span>
          <span class="font-mono text-xs tabular-nums text-muted">
            Kunci otomatis: {{ formattedCountdown }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="key" @click="vault.lockNow()">
            Kunci Sekarang
          </button>

          <button
            v-if="!confirmClearAll"
            type="button"
            class="key border-danger-edge text-danger"
            :disabled="vault.entries.value.length === 0"
            @click="confirmClearAll = true"
          >
            Hapus Semua History
          </button>

          <template v-else>
            <button type="button" class="key" @click="confirmClearAll = false">
              Batal
            </button>
            <button
              type="button"
              class="key border-danger-edge text-danger"
              @click="handleClearAll"
            >
              Ya, Hapus Semua
            </button>
          </template>
        </div>
      </div>

      <!-- Filter Row -->
      <div class="flex flex-wrap items-center gap-3">
        <select
          v-model="filterMode"
          aria-label="Filter mode"
          class="min-h-[36px] rounded-input border border-rule-2 bg-paper px-3 text-sm text-ink"
          @change="vault.touchActivity()"
        >
          <option value="all">Semua mode</option>
          <option value="strict">Strict</option>
          <option value="middle">Middle</option>
          <option value="low">Low</option>
        </select>

        <select
          v-model="filterAction"
          aria-label="Filter aksi"
          class="min-h-[36px] rounded-input border border-rule-2 bg-paper px-3 text-sm text-ink"
          @change="vault.touchActivity()"
        >
          <option value="all">Semua aksi</option>
          <option value="blocked">Diblokir</option>
          <option value="redacted">Disensor</option>
          <option value="bypassed">Dilewati</option>
          <option value="notified">Diperingatkan</option>
        </select>

        <select
          v-model="filterDate"
          aria-label="Filter tanggal"
          class="min-h-[36px] rounded-input border border-rule-2 bg-paper px-3 text-sm text-ink"
          @change="vault.touchActivity()"
        >
          <option value="all">Semua waktu</option>
          <option value="today">Hari ini</option>
          <option value="7d">7 hari terakhir</option>
        </select>
      </div>

      <!-- Data State: Loading -->
      <div v-if="vault.entriesState.value === 'loading'" class="space-y-2">
        <div class="h-10 w-full rounded-input bg-paper-3" />
        <div class="h-10 w-full rounded-input bg-paper-3" />
        <div class="h-10 w-full rounded-input bg-paper-3" />
      </div>

      <!-- Data State: Error -->
      <div
        v-else-if="vault.entriesState.value === 'error'"
        class="rounded-input border border-danger-edge bg-danger-wash p-4 text-sm"
      >
        <p class="font-medium text-danger">
          {{ vault.errorMessage.value ?? 'Gagal memuat riwayat terenkripsi.' }}
        </p>
        <button
          type="button"
          class="key mt-3"
          @click="vault.loadAndDecryptEntries()"
        >
          Coba Lagi
        </button>
      </div>

      <!-- Data State: Empty -->
      <div
        v-else-if="filteredEntries.length === 0"
        class="rounded-input border border-rule bg-paper-2 px-6 py-10 text-center"
      >
        <p class="font-display text-base font-medium text-ink">
          Belum ada riwayat deteksi di Vault
        </p>
        <p
          v-if="totalStatsCount > 0 && vault.entries.value.length === 0"
          class="mx-auto mt-1.5 max-w-[540px] text-sm leading-relaxed text-ink-2"
        >
          {{ totalStatsCount }} aktivitas pada <strong class="font-medium text-ink">Ringkasan lokal</strong> terjadi sebelum Master Password dibuat. Demi prinsip Zero-Knowledge, screenshot mentah tidak disimpan tanpa enkripsi sebelum sandi dibuat. Mulai sekarang, setiap deteksi baru akan otomatis terenkripsi dan tampil di sini.
        </p>
        <p v-else class="mt-1 text-sm text-ink-2">
          Saat Sensorin mendeteksi data sensitif pada unggahan atau paste teks/gambar, entri terenkripsi akan muncul di sini.
        </p>
      </div>

      <!-- Data State: Full (Table) -->
      <div v-else class="overflow-x-auto rounded-input border border-rule">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-rule bg-paper-2 text-muted">
              <th class="px-4 py-2.5 font-display text-xs font-medium">Waktu</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Domain</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Mode</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Aksi</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Temuan</th>
              <th class="px-4 py-2.5 text-right font-display text-xs font-medium">
                Detail
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-rule">
            <tr
              v-for="entry in filteredEntries"
              :key="entry.id"
              class="hover:bg-paper-2"
            >
              <td class="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-ink-2">
                {{ new Date(entry.createdAt).toLocaleString('id-ID') }}
              </td>
              <td class="max-w-[180px] truncate px-4 py-3 font-mono text-xs text-ink">
                {{ entry.payload.hostname }}
              </td>
              <td class="px-4 py-3 text-xs text-ink-2">
                {{ entry.payload.mode }}
              </td>
              <td class="px-4 py-3 text-xs font-medium text-ink">
                {{ actionLabel(entry.payload.actionTaken) }}
              </td>
              <td class="px-4 py-3">
                <div class="flex flex-col gap-0.5">
                  <span class="text-xs font-medium text-ink">
                    {{ entry.payload.findings[0]?.label ?? 'Temuan sensitif' }}
                    <template v-if="entry.payload.findings.length > 1">
                      (+{{ entry.payload.findings.length - 1 }})
                    </template>
                  </span>
                  <span class="font-mono text-xs text-muted">
                    {{ entry.payload.findings[0]?.maskedValue ?? '' }}
                  </span>
                </div>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="font-display text-xs font-medium text-accent hover:underline"
                  @click="openDetail(entry)"
                >
                  Periksa
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <DetailDrawer
      :entry="selectedEntry"
      :on-close="() => (selectedEntry = null)"
      :on-delete="vault.removeEntry"
    />
  </div>
</template>
