<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import ConfirmModal from './ConfirmModal.vue';
import LowAlertToast from './LowAlertToast.vue';
import ScanningToast from './ScanningToast.vue';
import { dismissOverlay, overlayState } from './state';
import StrictBlockModal from './StrictBlockModal.vue';

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && overlayState.view.kind !== 'idle') {
    dismissOverlay();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div class="font-body text-ink antialiased">
    <!-- Toast region (bottom-right) -->
    <div
      v-if="
        overlayState.view.kind === 'scanning' ||
        overlayState.view.kind === 'low-alert' ||
        overlayState.view.kind === 'error'
      "
      class="fixed bottom-4 right-4 z-[2147483647]"
    >
      <ScanningToast
        v-if="overlayState.view.kind === 'scanning'"
        :file-name="overlayState.view.fileName"
      />
      <LowAlertToast
        v-else-if="overlayState.view.kind === 'low-alert'"
        :file-name="overlayState.view.fileName"
        :findings="overlayState.view.findings"
        @dismiss="dismissOverlay"
      />
      <div
        v-else-if="overlayState.view.kind === 'error'"
        role="alert"
        class="cut flex w-[340px] max-w-[calc(100vw-2rem)] items-start justify-between gap-3 border-danger bg-paper p-4 text-ink"
      >
        <div class="min-w-0">
          <p class="font-display text-sm font-semibold text-danger">
            Pemindaian Sensorin gagal
          </p>
          <p class="mt-1 text-xs text-ink-2">
            {{ overlayState.view.message }}
          </p>
        </div>
        <button
          type="button"
          class="rounded-input p-1 text-muted hover:text-ink"
          aria-label="Tutup pesan kesalahan"
          @click="dismissOverlay"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Modal backdrop region -->
    <div
      v-if="
        overlayState.view.kind === 'confirm' ||
        overlayState.view.kind === 'strict-block'
      "
      class="fixed inset-0 z-[2147483647] flex items-center justify-center bg-graphite/70 p-4"
    >
      <ConfirmModal
        v-if="overlayState.view.kind === 'confirm'"
        :content-type="overlayState.view.contentType"
        :file-name="overlayState.view.fileName"
        :preview-url="overlayState.view.previewUrl"
        :text-preview="overlayState.view.textPreview"
        :detected-orientation="overlayState.view.detectedOrientation"
        :image-dimensions="overlayState.view.imageDimensions"
        :findings="overlayState.view.findings"
        @cancel="overlayState.view.resolve('cancel')"
        @redact="overlayState.view.resolve('redact')"
        @bypass="overlayState.view.resolve('bypass')"
      />
      <StrictBlockModal
        v-else-if="overlayState.view.kind === 'strict-block'"
        :content-type="overlayState.view.contentType"
        :file-name="overlayState.view.fileName"
        :preview-url="overlayState.view.previewUrl"
        :text-preview="overlayState.view.textPreview"
        :detected-orientation="overlayState.view.detectedOrientation"
        :image-dimensions="overlayState.view.imageDimensions"
        :findings="overlayState.view.findings"
        :allow-auto-blur="overlayState.view.allowAutoBlur"
        @cancel="overlayState.view.resolve('cancel')"
        @redact="overlayState.view.resolve('redact')"
      />
    </div>
  </div>
</template>
