<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{
  onUnlock: (password: string) => Promise<void>;
  onResetVault: () => Promise<void>;
}>();

const password = ref('');
const unlocking = ref(false);
const errorMsg = ref<string | null>(null);
const confirmReset = ref(false);
const resetting = ref(false);

async function submitUnlock(): Promise<void> {
  errorMsg.value = null;
  if (!password.value) {
    errorMsg.value = 'Masukkan Master Password atau PIN Anda.';
    return;
  }

  unlocking.value = true;
  try {
    await props.onUnlock(password.value);
    password.value = '';
  } catch (err) {
    errorMsg.value =
      err instanceof Error ? err.message : 'Master Password atau PIN tidak sesuai.';
  } finally {
    unlocking.value = false;
  }
}

async function handleReset(): Promise<void> {
  resetting.value = true;
  try {
    await props.onResetVault();
  } finally {
    resetting.value = false;
    confirmReset.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-[440px] space-y-5 py-8">
    <div class="flex items-start gap-3">
      <svg
        class="mt-0.5 h-5 w-5 shrink-0 text-accent"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        aria-hidden="true"
      >
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
      <div>
        <h3 class="font-display text-lg font-semibold text-ink">
          History Vault terkunci
        </h3>
        <p class="mt-1 text-sm text-ink-2">
          Masukkan Master Password atau PIN untuk mendekripsi riwayat deteksi dan pratinjau screenshot.
        </p>
      </div>
    </div>

    <form class="space-y-4" @submit.prevent="submitUnlock">
      <div>
        <label
          for="vault-unlock-password"
          class="block font-display text-sm font-medium text-ink"
        >
          Master Password / PIN
        </label>
        <input
          id="vault-unlock-password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          placeholder="Masukkan password Vault"
          class="mt-1.5 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted"
        />
      </div>

      <p v-if="errorMsg" class="text-sm text-danger">
        {{ errorMsg }}
      </p>

      <button
        type="submit"
        class="key key--primary w-full"
        :disabled="unlocking"
      >
        {{ unlocking ? 'Mendekripsi kunci...' : 'Buka History Vault' }}
      </button>
    </form>

    <div class="border-t border-rule pt-4">
      <div v-if="!confirmReset" class="flex items-center justify-between gap-2">
        <span class="text-xs text-muted">Lupa Master Password?</span>
        <button
          type="button"
          class="text-xs font-medium text-danger hover:underline"
          @click="confirmReset = true"
        >
          Reset Vault (Hapus Semua Data)
        </button>
      </div>

      <div
        v-else
        class="space-y-2.5 rounded-input border border-danger-edge bg-danger-wash p-3 text-xs text-ink"
      >
        <p class="font-medium text-danger">
          Konfirmasi penghapusan permanen
        </p>
        <p class="text-ink-2">
          Seluruh riwayat terenkripsi dan kunci Vault akan dihapus permanen agar Anda dapat membuat password baru.
        </p>
        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            class="key"
            @click="confirmReset = false"
          >
            Batalkan
          </button>
          <button
            type="button"
            class="key border-danger-edge text-danger"
            :disabled="resetting"
            @click="handleReset"
          >
            {{ resetting ? 'Menghapus...' : 'Ya, Hapus Semua Data' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
