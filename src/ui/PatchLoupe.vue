<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { formatDecimal } from '../lang/format';

import type { WedgeRow } from './gray-wedge';

// The patch under the pointer, its deviation from the report (before and after the correction, if
// there is a report) and where it stands: level with the patch, from the top or from the bottom of
// the image row, so that it stays inside the row.
const props = defineProps<{
  row: WedgeRow;
  deviation: { before: number; after: number } | null;
  place: { top: string } | { bottom: string };
}>();

const { t } = useI18n();

interface Part {
  key: string;
  name: string;
  color: string | null;
  // What is missing while the color is not there yet.
  missing: string | null;
}

// Camera, target, corrected, edge to edge: small differences show best at a shared edge. Without a
// target (its set is missing) there is nothing to compare with.
const parts = computed<Part[]>(() => {
  const { row } = props;
  const camera: Part = {
    key: 'camera',
    name: t('preview.labelCamera'),
    color: row.camera,
    missing: row.camera === null ? t('app.status.notMeasured') : null,
  };
  const corrected: Part = {
    key: 'corrected',
    name: t('preview.labelCorrected'),
    color: row.corrected,
    missing: row.corrected === null ? t('app.status.notComputed') : null,
  };
  if (row.target === null) {
    return [camera, corrected];
  }
  const target: Part = {
    key: 'target',
    name: t('preview.loupe.target'),
    color: row.target,
    missing: null,
  };
  return [camera, target, corrected];
});
// With the target in the middle each deviation stands under the edge between the two colors it
// compares: camera to target before the correction, target to corrected after it.
const edges = computed(() =>
  props.deviation === null || props.row.target === null
    ? null
    : {
        before: formatDecimal(props.deviation.before),
        after: formatDecimal(props.deviation.after),
      },
);
</script>

<template>
  <!-- Left of the side column, over the image, as the details of the measuring field. -->
  <div
    class="pointer-events-none absolute right-[calc(var(--side-column)+0.75rem)] z-20 w-64 rounded bg-zinc-950 p-3 text-white shadow-lg [--stripe-line:rgb(255_255_255/0.28)]"
    :style="place"
    data-testid="patch-loupe"
  >
    <p class="text-sm font-medium">{{ t('preview.loupe.title', { id: row.id }) }}</p>
    <div class="mt-2 flex h-20 overflow-hidden rounded-xs">
      <i
        v-for="part in parts"
        :key="part.key"
        class="block flex-1"
        :class="{ 'stripe-empty': part.color === null }"
        :style="{ background: part.color ?? undefined }"
        :data-part="part.key"
      ></i>
    </div>
    <p v-if="edges !== null" class="relative mt-1 h-4 text-[11px] tabular-nums">
      <span class="absolute left-1/3 -translate-x-1/2 whitespace-nowrap" data-edge="before">
        {{ t('preview.loupe.deviation', { value: edges.before }) }}
      </span>
      <span class="absolute left-2/3 -translate-x-1/2 whitespace-nowrap" data-edge="after">
        {{ t('preview.loupe.deviation', { value: edges.after }) }}
      </span>
    </p>
    <div class="mt-1 flex text-center">
      <div v-for="part in parts" :key="part.key" class="min-w-0 flex-1">
        <p class="text-xs leading-tight">{{ part.name }}</p>
        <p v-if="part.missing !== null" class="text-[11px] leading-tight text-white/60">
          {{ part.missing }}
        </p>
      </div>
    </div>
  </div>
</template>
