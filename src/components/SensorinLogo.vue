<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number;
  }>(),
  {
    size: 28,
  },
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    class="shrink-0"
  >
    <!-- Precision shield -->
    <path
      d="M16 3L5.5 7.2V15.5C5.5 22.1 10 27.3 16 29.2C22 27.3 26.5 22.1 26.5 15.5V7.2L16 3Z"
      class="fill-accent stroke-accent-edge"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
    <!-- Scan & redaction bars -->
    <rect x="10.5" y="10" width="11" height="2.6" rx="1" class="fill-paper" />
    <rect x="9" y="14.6" width="14" height="3.2" rx="1" class="fill-paper" />
    <!-- Amber detection node -->
    <circle cx="16" cy="21.8" r="2.1" class="fill-warning" />
  </svg>
</template>
