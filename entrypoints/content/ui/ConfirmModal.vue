<script setup lang="ts">
import SensorinLogo from '@/src/components/SensorinLogo.vue';
import type { DetectionFinding, ImageDimensions } from '@/src/shared/types';
import BboxPreview from './BboxPreview.vue';

defineProps<{
  contentType?: 'image' | 'text';
  fileName: string;
  previewUrl?: string;
  textPreview?: string;
  detectedOrientation?: number;
  imageDimensions: ImageDimensions;
  findings: readonly DetectionFinding[];
}>();

const emit = defineEmits<{
  redact: [];
  cancel: [];
  bypass: [];
}>();
</script>

<template>
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="sensorin-confirm-title"
    class="cut w-full max-w-[840px] overflow-hidden border-warning bg-paper text-ink"
  >
    <!-- Amber/Yellow Alert Header Strip -->
    <div
      class="flex items-start justify-between gap-4 border-b border-warning bg-warning-wash px-5 py-3.5"
    >
      <div class="flex min-w-0 items-start gap-3">
        <div
          class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-input border border-warning bg-paper text-warning"
        >
          <svg
            class="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="M12 9v4m0 4h.01" stroke-linecap="round" />
            <path
              d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
              stroke-linejoin="round"
            />
          </svg>
        </div>
        <div class="min-w-0">
          <h2
            id="sensorin-confirm-title"
            class="font-display text-lg font-semibold text-ink"
          >
            Peringatan Data Sensitif Terdeteksi
          </h2>
          <p class="mt-0.5 text-sm text-ink-2">
            Ditemukan {{ findings.length }} temuan sensitif pada
            <span class="font-mono text-xs text-ink">{{ fileName }}</span>.
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5 text-xs font-medium text-ink-2">
        <SensorinLogo :size="18" />
        <span class="font-display">Sensorin</span>
      </div>
    </div>

    <div
      class="grid grid-cols-1 gap-5 p-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      <div
        v-if="contentType === 'text'"
        class="graphite flex min-h-[220px] max-h-[380px] w-full flex-col overflow-hidden rounded-input border border-rule p-3"
      >
        <p class="mb-2 font-display text-xs font-medium text-graphite-muted">
          Pratinjau teks tersensor (preview)
        </p>
        <pre
          class="flex-1 overflow-auto whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-graphite-ink"
        >{{ textPreview }}</pre>
      </div>

      <div v-else-if="previewUrl" class="space-y-2">
        <BboxPreview
          :preview-url="previewUrl"
          :image-dimensions="imageDimensions"
          :findings="findings"
        />
        <p
          v-if="detectedOrientation"
          class="text-xs font-medium text-warning"
        >
          Orientasi kartu terbalik/miring ({{ detectedOrientation }}°) terdeteksi dan dipulihkan otomatis.
        </p>
      </div>

      <div class="flex min-w-0 flex-col justify-between gap-4">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 text-muted">
            <svg
              class="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
              <path d="M9 12h6M9 16h4" stroke-linecap="round" />
            </svg>
            <h3 class="font-display text-sm font-medium text-muted">
              Rincian temuan lokal
            </h3>
          </div>

          <ul
            class="mt-2 max-h-[240px] divide-y divide-rule overflow-y-auto border-y border-rule"
          >
            <li
              v-for="item in findings"
              :key="item.id"
              class="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <div class="flex min-w-0 items-start gap-2">
                <svg
                  class="mt-0.5 h-4 w-4 shrink-0"
                  :class="
                    item.severity === 'high'
                      ? 'text-danger'
                      : item.severity === 'medium'
                        ? 'text-warning'
                        : 'text-muted'
                  "
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4m0 4h.01" stroke-linecap="round" />
                </svg>
                <div class="min-w-0">
                  <p class="truncate font-medium text-ink">{{ item.label }}</p>
                  <p class="text-xs text-muted">
                    Risiko:
                    <span
                      :class="
                        item.severity === 'high'
                          ? 'font-medium text-danger'
                          : item.severity === 'medium'
                            ? 'font-medium text-warning'
                            : 'text-ink-2'
                      "
                    >
                      {{ item.severity }}
                    </span>
                  </p>
                </div>
              </div>
              <span class="shrink-0 font-mono text-xs text-ink-2">
                {{ item.maskedValue }}
              </span>
            </li>
          </ul>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-muted underline decoration-rule-2 underline-offset-4 hover:text-ink"
            @mousedown.prevent
            @click="emit('bypass')"
          >
            <span>Tetap Kirim</span>
          </button>

          <div class="flex items-center gap-2.5">
            <button
              type="button"
              class="key inline-flex items-center gap-1.5"
              @mousedown.prevent
              @click="emit('cancel')"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" stroke-linecap="round" />
              </svg>
              <span>Batalkan</span>
            </button>
            <button
              type="button"
              class="key key--primary inline-flex items-center gap-1.5"
              @mousedown.prevent
              @click="emit('redact')"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" stroke-linecap="round" />
                <path d="M1 1l22 22" stroke-linecap="round" />
              </svg>
              <span>Sensor &amp; Kirim</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
