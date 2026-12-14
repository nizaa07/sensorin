<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { DecryptedHistoryEntry } from '@/src/vault/types';

const props = defineProps<{
  entry: DecryptedHistoryEntry | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void>;
}>();

const showOriginalImage = ref(false);
const showBoundingBoxes = ref(true);
const imgDimensions = ref({ width: 0, height: 0 });
const deleting = ref(false);

watch(
  () => props.entry?.id,
  () => {
    showOriginalImage.value = false;
    imgDimensions.value = { width: 0, height: 0 };
  },
);

function onImageLoad(event: Event): void {
  const img = event.target as HTMLImageElement;
  imgDimensions.value = {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
  };
}

const boxOverlays = computed(() => {
  if (!props.entry || !showBoundingBoxes.value) return [];
  const { width, height } = imgDimensions.value;
  if (width <= 0 || height <= 0) return [];

  return props.entry.payload.findings
    .filter((f) => f.bbox !== undefined)
    .map((f) => {
      const b = f.bbox!;
      const left = Math.max(0, (b.x0 / width) * 100);
      const top = Math.max(0, (b.y0 / height) * 100);
      const w = Math.min(100 - left, ((b.x1 - b.x0) / width) * 100);
      const h = Math.min(100 - top, ((b.y1 - b.y0) / height) * 100);
      return {
        id: f.id,
        label: f.label,
        style: {
          left: `${left}%`,
          top: `${top}%`,
          width: `${Math.max(2, w)}%`,
          height: `${Math.max(2, h)}%`,
        },
      };
    });
});

async function handleDelete(): Promise<void> {
  if (!props.entry) return;
  deleting.value = true;
  try {
    await props.onDelete(props.entry.id);
    props.onClose();
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div
    v-if="entry"
    class="fixed inset-0 z-50 flex justify-end bg-graphite/60"
    @click.self="onClose"
  >
    <aside
      role="dialog"
      aria-modal="true"
      aria-label="Detail riwayat deteksi"
      class="flex h-full w-full max-w-[540px] flex-col border-l border-rule bg-paper p-6 text-ink"
    >
      <header class="flex items-start justify-between gap-4 border-b border-rule pb-4">
        <div class="min-w-0">
          <h3 class="truncate font-display text-lg font-semibold text-ink">
            {{ entry.payload.hostname }}
          </h3>
          <p class="mt-0.5 truncate font-mono text-xs text-muted">
            {{ new Date(entry.createdAt).toLocaleString('id-ID') }}
          </p>
        </div>
        <button
          type="button"
          class="key"
          aria-label="Tutup panel detail"
          @click="onClose"
        >
          Tutup
        </button>
      </header>

      <div class="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        <template v-if="entry.payload.contentType === 'text'">
          <div
            class="graphite rounded-input border border-rule p-3"
          >
            <p class="mb-2 font-display text-xs font-medium text-graphite-muted">
              Cuplikan teks tersensor (terenkripsi di Vault)
            </p>
            <pre
              class="max-h-[280px] overflow-auto whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-graphite-ink"
            >{{ entry.payload.redactedTextPreview ?? '(Tidak ada cuplikan teks)' }}</pre>
          </div>
        </template>

        <template v-else>
          <!-- Controls for anti-shoulder-surfing & bbox -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              class="key"
              @click="showOriginalImage = !showOriginalImage"
            >
              {{ showOriginalImage ? 'Sembunyikan Gambar' : 'Tampilkan Gambar Asli' }}
            </button>

            <label class="flex cursor-pointer items-center gap-2 text-xs text-ink-2">
              <input
                v-model="showBoundingBoxes"
                type="checkbox"
                class="h-4 w-4 accent-accent"
              />
              <span>Tampilkan Bounding Box</span>
            </label>
          </div>

          <!-- Graphite Screenshot Inspector -->
          <div
            class="graphite relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-input border border-rule p-3"
          >
            <div class="relative inline-block max-h-[340px] max-w-full">
              <img
                v-if="entry.payload.rawImageDataUrl"
                :src="entry.payload.rawImageDataUrl"
                alt="Screenshot terenkripsi dari History Vault"
                class="block max-h-[340px] max-w-full object-contain transition-opacity duration-150"
                :class="showOriginalImage ? 'blur-none' : 'blur-xl'"
                @load="onImageLoad"
              />
              <div
                v-for="box in boxOverlays"
                :key="box.id"
                :style="box.style"
                :title="box.label"
                class="pointer-events-none absolute border-2 border-accent-2 bg-accent/20"
              />
            </div>
            <span
              v-if="!showOriginalImage"
              class="pointer-events-none absolute rounded-input bg-graphite/90 px-3 py-1.5 text-xs text-graphite-ink"
            >
              Gambar diburamkan untuk privasi layar
            </span>
          </div>
        </template>

        <!-- Metadata & Findings -->
        <div class="space-y-2 border-t border-rule pt-4 text-sm">
          <div class="flex items-center justify-between">
            <span class="text-muted">Mode &amp; Aksi</span>
            <span class="font-display font-medium text-ink">
              {{ entry.payload.mode }} / {{ entry.payload.actionTaken }}
            </span>
          </div>
          <div class="flex items-start justify-between gap-4">
            <span class="shrink-0 text-muted">URL Halaman</span>
            <span class="break-all text-right font-mono text-xs text-ink-2">
              {{ entry.payload.pageUrl }}
            </span>
          </div>
        </div>

        <div class="space-y-2 border-t border-rule pt-4">
          <h4 class="font-display text-sm font-medium text-muted">
            Daftar temuan ({{ entry.payload.findings.length }})
          </h4>
          <ul class="divide-y divide-rule border-y border-rule">
            <li
              v-for="item in entry.payload.findings"
              :key="item.id"
              class="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate font-medium text-ink">{{ item.label }}</p>
                <p class="text-xs text-muted">
                  Risiko: {{ item.severity }}
                </p>
              </div>
              <span class="shrink-0 font-mono text-xs text-ink-2">
                {{ item.maskedValue }}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <footer class="mt-4 flex items-center justify-end border-t border-rule pt-4">
        <button
          type="button"
          class="key border-danger-edge text-danger"
          :disabled="deleting"
          @click="handleDelete"
        >
          {{ deleting ? 'Menghapus...' : 'Hapus Entri Ini' }}
        </button>
      </footer>
    </aside>
  </div>
</template>
