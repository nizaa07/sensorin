<script setup lang="ts">
import { computed } from 'vue';
import type { DetectionFinding, ImageDimensions } from '@/src/shared/types';

const props = defineProps<{
  previewUrl: string;
  imageDimensions: ImageDimensions;
  findings: readonly DetectionFinding[];
  blurred?: boolean;
}>();

const boxOverlays = computed(() => {
  const { width, height } = props.imageDimensions;
  if (width <= 0 || height <= 0) return [];

  return props.findings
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
</script>

<template>
  <div
    class="graphite relative flex min-h-[220px] max-h-[380px] w-full items-center justify-center overflow-hidden rounded-input border border-rule p-3"
  >
    <div class="relative inline-block max-h-[350px] max-w-full">
      <img
        :src="previewUrl"
        alt="Pratinjau gambar yang dipindai Sensorin"
        class="block max-h-[350px] max-w-full object-contain"
        :class="blurred ? 'blur-lg' : ''"
      />
      <div
        v-for="box in boxOverlays"
        :key="box.id"
        :style="box.style"
        :title="box.label"
        class="pointer-events-none absolute border-2 border-accent-2 bg-accent/20"
      />
    </div>
  </div>
</template>
