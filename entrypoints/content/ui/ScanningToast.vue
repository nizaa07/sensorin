<script setup lang="ts">
defineProps<{
  fileName: string;
}>();
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    class="cut flex items-center gap-3 px-4 py-3 text-ink"
  >
    <svg
      class="h-4 w-4 shrink-0 text-accent motion-safe:animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" class="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
    <div class="min-w-0">
      <p class="font-display text-sm font-medium text-ink">
        Sensorin memindai gambar secara lokal
      </p>
      <p class="truncate font-mono text-xs text-muted">
        {{ fileName }}
      </p>
    </div>
  </div>
</template>
