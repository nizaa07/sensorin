<script setup lang="ts">
import type { DetectionFinding } from '@/src/shared/types';

defineProps<{
  fileName: string;
  findings: readonly DetectionFinding[];
}>();

const emit = defineEmits<{
  dismiss: [];
}>();
</script>

<template>
  <div
    role="alert"
    class="cut w-[350px] max-w-[calc(100vw-2rem)] overflow-hidden border-warning bg-paper text-ink"
  >
    <div
      class="flex items-center justify-between gap-3 border-b border-warning bg-warning-wash px-4 py-2.5"
    >
      <div class="flex items-center gap-2 text-warning">
        <svg
          class="h-4 w-4 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M12 9v4m0 4h.01" stroke-linecap="round" />
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke-linejoin="round" />
        </svg>
        <h3 class="font-display text-sm font-semibold text-ink">
          Peringatan Data Sensitif (Mode Low)
        </h3>
      </div>
      <button
        type="button"
        class="rounded-input p-1 text-ink-2 hover:text-ink"
        aria-label="Tutup peringatan"
        @click="emit('dismiss')"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>

    <div class="p-4">
      <p class="text-sm text-ink-2">
        Ditemukan {{ findings.length }} temuan pada
        <span class="font-mono text-xs text-ink">{{ fileName }}</span>.
      </p>

      <ul class="mt-2.5 divide-y divide-rule border-t border-rule">
        <li
          v-for="item in findings.slice(0, 3)"
          :key="item.id"
          class="flex items-center justify-between gap-2 py-1.5 text-xs"
        >
          <span class="truncate text-ink">{{ item.label }}</span>
          <span class="shrink-0 font-mono text-ink-2">{{ item.maskedValue }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
