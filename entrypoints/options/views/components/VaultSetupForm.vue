<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{
  onSetup: (password: string) => Promise<void>;
}>();

const password = ref('');
const confirm = ref('');
const submitting = ref(false);
const errorMsg = ref<string | null>(null);

const strengthScore = computed(() => {
  const val = password.value;
  if (!val) return 0;
  let score = 0;
  if (val.length >= 4) score += 2;
  if (val.length >= 8) score += 2;
  if (val.length >= 12) score += 2;
  if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score += 2;
  if (/\d/.test(val) && /[^A-Za-z0-9]/.test(val)) score += 2;
  return Math.min(10, score);
});

const strengthLabel = computed(() => {
  if (strengthScore.value === 0) return 'Belum diisi';
  if (strengthScore.value <= 4) return 'Lemah';
  if (strengthScore.value <= 7) return 'Cukup';
  return 'Kuat';
});

async function submit(): Promise<void> {
  errorMsg.value = null;
  if (password.value.length < 4) {
    errorMsg.value = 'Master Password atau PIN minimal 4 karakter.';
    return;
  }
  if (password.value !== confirm.value) {
    errorMsg.value = 'Konfirmasi password tidak cocok.';
    return;
  }

  submitting.value = true;
  try {
    await props.onSetup(password.value);
    password.value = '';
    confirm.value = '';
  } catch (err) {
    errorMsg.value =
      err instanceof Error ? err.message : 'Gagal membuat Vault terenkripsi.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-[520px] space-y-5 py-4">
    <div>
      <h3 class="font-display text-lg font-semibold text-ink">
        Buat Master Password History Vault
      </h3>
      <p class="mt-1.5 text-sm leading-relaxed text-ink-2">
        Screenshot yang terdeteksi mengandung data sensitif dienkripsi secara lokal di perangkat Anda menggunakan Web Crypto API (RSA-OAEP + AES-GCM + PBKDF2). Tanpa Master Password, gambar mentah tidak dapat didekripsi oleh siapa pun.
      </p>
    </div>

    <form class="space-y-4" @submit.prevent="submit">
      <div>
        <label
          for="vault-setup-password"
          class="block font-display text-sm font-medium text-ink"
        >
          Master Password atau PIN
        </label>
        <input
          id="vault-setup-password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          placeholder="Minimal 4 karakter (disarankan 10+ karakter)"
          class="mt-1.5 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted"
        />

        <!-- Mono-cell strength meter -->
        <div class="mt-2 flex items-center justify-between gap-3">
          <div class="grid flex-1 grid-cols-10 gap-1" aria-hidden="true">
            <span
              v-for="idx in 10"
              :key="idx"
              class="h-1.5 rounded-[2px]"
              :class="idx <= strengthScore ? 'bg-accent' : 'bg-paper-3'"
            />
          </div>
          <span class="font-mono text-xs text-muted">
            {{ strengthLabel }}
          </span>
        </div>
      </div>

      <div>
        <label
          for="vault-setup-confirm"
          class="block font-display text-sm font-medium text-ink"
        >
          Ulangi Master Password / PIN
        </label>
        <input
          id="vault-setup-confirm"
          v-model="confirm"
          type="password"
          autocomplete="new-password"
          placeholder="Ketik ulang password yang sama"
          class="mt-1.5 w-full rounded-input border border-rule-2 bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted"
        />
      </div>

      <p v-if="errorMsg" class="text-sm text-danger">
        {{ errorMsg }}
      </p>

      <button
        type="submit"
        class="key key--primary w-full"
        :disabled="submitting"
      >
        {{ submitting ? 'Menyiapkan kunci enkripsi...' : 'Aktifkan History Vault Terenkripsi' }}
      </button>
    </form>
  </div>
</template>
