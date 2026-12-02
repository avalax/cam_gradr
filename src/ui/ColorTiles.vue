<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import type { WedgeRow } from './gray-wedge';

const { t } = useI18n();
// The chromatic patches per card, or with `grays` the neutral patches as one card from light to dark,
// in two columns like the two gray columns of the cards. `marked` rings the patch the pointer is on,
// here or in the list of the largest deviations.
const props = defineProps<{
  cards: readonly (readonly WedgeRow[])[];
  grays?: boolean;
  marked?: string | null;
}>();
// The patch under the pointer with its element, which places the loupe; null when the pointer leaves.
const emit = defineEmits<{ point: [patch: { id: string; element: HTMLElement } | null] }>();

// Target only if there is a reference set.
const hasTarget = computed(() =>
  props.cards.some((card) => card.some((row) => row.target !== null)),
);
const label = computed(() => {
  if (props.grays) {
    return hasTarget.value ? 'wedge.grayAria' : 'wedge.grayAriaNoTarget';
  }
  return hasTarget.value ? 'wedge.tilesAria' : 'wedge.tilesAriaNoTarget';
});
// A white ring with a dark edge, visible on light and dark patches, above its neighbors.
const MARKED =
  'relative z-10 outline-2 outline-offset-1 outline-white shadow-[0_0_0_1px_#18181b,0_0_0_4px_#18181b]';
// The target between the two colors it is compared with.
const stripes = computed(() =>
  hasTarget.value
    ? (['camera', 'target', 'corrected'] as const)
    : (['camera', 'corrected'] as const),
);

function point(id: string, event: PointerEvent): void {
  emit('point', { id, element: event.currentTarget as HTMLElement });
}
</script>

<template>
  <!-- Each patch is split into strips: camera, target, corrected (the cards are stacked). A color
       that is not there yet (no measurement, no correction) leaves its strip hatched. The loupe
       beside the column names the strips; it follows the pointer only, screen readers get the
       label. -->
  <div
    class="flex size-full flex-col gap-1.5"
    role="img"
    :aria-label="t(label)"
    :data-testid="grays ? 'gray-tiles' : 'color-tiles'"
    @pointerleave="emit('point', null)"
  >
    <div
      v-for="(card, index) in cards"
      :key="index"
      class="grid min-h-0 flex-1 gap-0.5"
      :class="grays ? 'grid-cols-2' : 'grid-cols-3'"
    >
      <div
        v-for="row in card"
        :key="row.id"
        class="flex min-h-0 overflow-hidden rounded-[1px]"
        :class="{ [MARKED]: row.id === marked }"
        :data-patch="row.id"
        @pointerenter="point(row.id, $event)"
      >
        <i
          v-for="stripe in stripes"
          :key="stripe"
          class="block min-w-0 flex-1"
          :class="{ 'stripe-empty': row[stripe] === null }"
          :style="{ background: row[stripe] ?? undefined }"
          :data-stripe="stripe"
        ></i>
      </div>
    </div>
  </div>
</template>
