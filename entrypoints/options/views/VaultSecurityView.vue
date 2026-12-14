<script setup lang="ts">
import { ref } from 'vue';
import type { useVault } from '@/src/composables/useVault';
import type { ExtensionSettings } from '@/src/shared/types';

const props = defineProps<{
  settings: ExtensionSettings;
  vault: ReturnType<typeof useVault>;
  onPatch: (patch: Partial<ExtensionSettings>) => Promise<void>;
}>();

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const savingPassword = ref(false);
const passwordError = ref<string | null>(null);
const passwordSuccess = ref<string | null>(null);

const autoLockOptions = [1, 5, 15, 30] as const;
const retentionOptions = [20, 50, 100] as const;

async function handleChangePassword(): Promise<void> {
  passwordError.value = null;
  passwordSuccess.value = null;

  if (!oldPassword.value || !newPassword.value) {
    passwordError.value = 'Isi password lama dan password baru terlebih dahulu.';
    return;
  }
  if (newPassword.value.length < 4) {
    passwordError.value = 'Master Password baru minimal 4 karakter.';
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = 'Konfirmasi password baru tidak cocok.';
    return;
  }

  savingPassword.value = true;
  try {
    await props.vault.updateMasterPassword(oldPassword.value, newPassword.value);
    oldPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
    passwordSuccess.value =
      'Master Password diperbarui. Seluruh riwayat terenkripsi tetap dapat diakses.';
  } catch (err) {
    passwordError.value =
      err instanceof Error ? err.message : 'Gagal memperbarui Master Password.';
  } finally {
    savingPassword.value = false;
  }
}
</script>

<template>
  <div class="space-y-8">
    <header class="border-b border-rule pb-4">
      <h2 class="font-display text-xl font-semibold text-ink">
        Keamanan Vault
      </h2>
      <p class="mt-1 text-sm text-ink-2">
        Kelola Master Password, durasi kunci otomatis, dan batas retensi riwayat lokal.
      </p>
    </header>

    <!-- Ganti Master Password -->
    <section class="space-y-4 border-b border-rule pb-6">
      <h3 class="font-display text-lg font-medium text-ink">
        Ganti Master Password
      </h3>

      <div
        v-if="vault.status.value === 'uninitialized'"
        class="rounded-input border border-rule bg-paper-2 px-4 py-4 text-sm text-ink-2"
      >
        Vault belum diinisialisasi. Buat Master Password terlebih dahulu di tab History Vault.
      </div>

      <form
        v-else
        class="max-w-[460px] space-y-3.5"
        @submit.prevent="handleChangePassword"
      >
        <div>
          <label
            for="sec-old-password"
            class="block font-display text-sm font-medium text-ink"
          >
            Master Password saat ini
          </label>
          <input
            id="sec-old-password"
            v-model="oldPassword"
            type="password"
            autocomplete="current-password"
            class="mt-1 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink"
          />
        </div>

        <div>
          <label
            for="sec-new-password"
            class="block font-display text-sm font-medium text-ink"
          >
            Master Password baru
          </label>
          <input
            id="sec-new-password"
            v-model="newPassword"
            type="password"
            autocomplete="new-password"
            class="mt-1 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink"
          />
        </div>

        <div>
          <label
            for="sec-confirm-password"
            class="block font-display text-sm font-medium text-ink"
          >
            Konfirmasi Master Password baru
          </label>
          <input
            id="sec-confirm-password"
            v-model="confirmPassword"
            type="password"
            autocomplete="new-password"
            class="mt-1 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink"
          />
        </div>

        <p v-if="passwordError" class="text-sm text-danger">
          {{ passwordError }}
        </p>
        <p v-if="passwordSuccess" class="text-sm text-safe">
          {{ passwordSuccess }}
        </p>

        <button
          type="submit"
          class="key key--primary"
          :disabled="savingPassword"
        >
          {{ savingPassword ? 'Menyimpan...' : 'Perbarui Master Password' }}
        </button>
      </form>
    </section>

    <!-- Auto-Lock & Retention -->
    <section class="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div class="space-y-2">
        <label
          for="sec-autolock"
          class="block font-display text-base font-medium text-ink"
        >
          Kunci otomatis saat idle
        </label>
        <p class="text-xs text-ink-2">
          Kunci dekripsi dihapus dari memori setelah tidak ada aktivitas selama durasi ini.
        </p>
        <select
          id="sec-autolock"
          :value="settings.vaultAutoLockMinutes"
          class="min-h-[38px] w-full max-w-[220px] rounded-input border border-rule-2 bg-paper px-3 text-sm text-ink"
          @change="
            onPatch({
              vaultAutoLockMinutes: Number(
                ($event.target as HTMLSelectElement).value,
              ),
            })
          "
        >
          <option v-for="min in autoLockOptions" :key="min" :value="min">
            {{ min }} menit
          </option>
        </select>
      </div>

      <div class="space-y-2">
        <label
          for="sec-retention"
          class="block font-display text-base font-medium text-ink"
        >
          Batas penyimpanan history
        </label>
        <p class="text-xs text-ink-2">
          Entri terlama otomatis dipangkas saat jumlah riwayat di IndexedDB melewati batas.
        </p>
        <select
          id="sec-retention"
          :value="settings.historyRetentionLimit"
          class="min-h-[38px] w-full max-w-[220px] rounded-input border border-rule-2 bg-paper px-3 text-sm text-ink"
          @change="
            onPatch({
              historyRetentionLimit: Number(
                ($event.target as HTMLSelectElement).value,
              ),
            })
          "
        >
          <option v-for="cap in retentionOptions" :key="cap" :value="cap">
            {{ cap }} item
          </option>
        </select>
      </div>
    </section>
  </div>
</template>
