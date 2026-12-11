<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { I18nT, useI18n } from 'vue-i18n';

import { useChartStore, useColorChartStore } from '../chart/chart-store';
import { lookedLut } from '../look/look';
import { useLookStore } from '../look/look-store';
import { CUBE_SIZES, formatCube } from '../lut/cube';
import type { CubeSize } from '../lut/cube';
import { downloadFile } from '../lut/download';
import { useExportStore } from '../lut/export-store';
import { buildLut } from '../lut/lut';
import { FULL_STRENGTH, usePreviewStore } from '../lut/preview-store';
import { useReferenceStore } from '../reference/reference-store';
import type { ColorModel } from '../solve/fit';
import { useSolveStore } from '../solve/solve-store';

import { exportFileName, exportNotes, exportTitle } from './export-file';
import type { ExportLook } from './export-file';
import LutSlices from './LutSlices.vue';
import ChoiceChips from './ChoiceChips.vue';
import { LINK_BUTTON } from './control-styles';
import { IMAGE_BAND, IMAGE_BLOCK, imageWidth } from './image-size';
import LookBar from './LookBar.vue';
import { usePreviewArea } from './preview-area';
import ProjectBar from './ProjectBar.vue';
import { cubeSizeText } from './lut-slices';
import { fittedReferenceLabel } from './reference-label';
import StageLabel from './StageLabel.vue';

const emit = defineEmits<{ goto: [tab: 'color'] }>();

// What each size is for, under its file size.
const SIZE_HINTS = {
  17: 'export.lut.hintSmall',
  33: 'export.lut.hintDefault',
  65: 'export.lut.hintLarge',
} as const satisfies Record<CubeSize, string>;

const { t } = useI18n();

const solve = useSolveStore();
const { model, referenceName } = storeToRefs(solve);
const { selected, sets } = storeToRefs(useReferenceStore());
const gray = useChartStore();
const color = useColorChartStore();
const preview = usePreviewStore();
const looks = useLookStore();

// The settings of the export: the size (a project file saves it) and what the project file
// includes, both kept in a store.
const exportSettings = useExportStore();
const { size, withStills, withLooks } = storeToRefs(exportSettings);

// What the project file contains, as the checkboxes below set it: per card pair the corner points
// (only with the still images they belong to) and the measured patches, and the look LUT only with
// the look LUTs.
function chartFacts(state: { points: Record<number, unknown[]>; measurements: object }): string {
  const corners = withStills.value
    ? Object.values(state.points).reduce((sum, list) => sum + list.length, 0)
    : 0;
  const fields = Object.keys(state.measurements).length;
  if (corners === 0) {
    return fields === 0 ? '–' : t('export.project.fields', { fields: String(fields) });
  }
  return t('export.project.corners', { corners: String(corners), fields: String(fields) });
}
const facts = computed(() => [
  { label: t('app.tabs.gray'), value: chartFacts(gray.committed()) },
  { label: t('app.tabs.color'), value: chartFacts(color.committed()) },
  {
    label: t('export.project.correction'),
    value: model.value === null ? '–' : t('export.project.correctionValue'),
  },
  // The set the file names: the one the correction was fitted with (marked while it is missing), or
  // without a correction the active one.
  {
    label: t('export.project.reference'),
    value: fittedReferenceLabel(
      model.value === null ? (selected.value?.name ?? null) : referenceName.value,
      sets.value,
    ),
  },
  {
    label: t('look.label'),
    value:
      preview.look === null || !withLooks.value
        ? '–'
        : t('export.project.lookValue', { name: preview.look, strength: preview.strength }),
  },
]);

// The file takes the look LUT the preview shows, at its strength.
const chosen = computed(() => looks.find(preview.look));
const exportLook = computed<ExportLook | null>(() =>
  chosen.value === null ? null : { name: chosen.value.name, strength: preview.strength },
);
const sizeOptions = computed(() =>
  CUBE_SIZES.map((option) => ({
    key: String(option),
    value: option,
    label: t('export.lut.sizeOption', { size: option }),
    detail: cubeSizeText(option),
    hint: t(SIZE_HINTS[option]),
  })),
);
const sliceLook = computed(() =>
  chosen.value === null ? null : { lut: chosen.value, amount: preview.strength / FULL_STRENGTH },
);
const fileName = computed(() => exportFileName(size.value, exportLook.value));
const fileInfo = computed(() => t('export.lut.points', { size: size.value }));

// The export is as tall as the preview: an invisible copy of the preview's image area (band, image
// and, while the preview has an image, the look bar) follows the same rules as the image of the
// other tabs, so the height follows the window and never depends on the tab opened before.
const previewArea = usePreviewArea();

// The button only works with a correction, so the template hands it over.
function download(current: ColorModel): void {
  const lut = lookedLut(
    buildLut(current, size.value),
    chosen.value,
    preview.strength / FULL_STRENGTH,
  );
  downloadFile(
    fileName.value,
    formatCube(lut, exportTitle(exportLook.value), exportNotes(exportLook.value)),
    'text/plain',
  );
}
</script>

<template>
  <!-- On the grid of the other tabs: the LUT where their image is (as wide as the image), the
       project where their side column and their text column are (together at least 32 rem, and the
       gap of 1.5 rem between them). On a wide but short window both stay together and the project
       takes the free room up to the right edge, as the text column on the other tabs. On a narrow
       window LUT and project stack in one column as wide as the tab: without that column the grid
       would take the width of the invisible copy of the image below, which is as wide as the image
       would be on one screen, and reach beyond the window. -->
  <section class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,max-content)_minmax(33.5rem,1fr)]">
    <!-- Invisible, under the LUT card: gives the export the height of the preview and the width of
         its image. -->
    <div
      :class="[IMAGE_BLOCK, 'invisible col-start-1 row-start-1']"
      :style="{ width: imageWidth(previewArea.aspect) }"
      aria-hidden="true"
      data-testid="export-sizer"
    >
      <StageLabel state="off" :class="IMAGE_BAND" />
      <div :style="{ aspectRatio: previewArea.aspect }"></div>
      <LookBar v-if="previewArea.shown" />
    </div>
    <!-- Without color correction you see what you would get: same layout, but grayed out. Its own
         content does not widen the column (as a container of its width it has inline size
         containment): the copy above sets it. A narrow card (under 30 rem, windows up to about
         1110 px) lies beside a short image: it leaves out the description, which the hints of the
         sizes sum up, so that it is not taller than the preview. -->
    <article
      class="@container/lut col-start-1 row-start-1 flex min-w-0 flex-col gap-2 rounded-lg border p-3"
      :class="
        model === null ? 'border-dashed border-zinc-300 bg-zinc-100' : 'border-zinc-300 bg-zinc-50'
      "
      aria-labelledby="lut-heading"
    >
      <h2 id="lut-heading" class="text-sm font-semibold">{{ t('export.lut.heading') }}</h2>
      <I18nT
        keypath="export.lut.description"
        tag="p"
        scope="global"
        class="text-xs text-zinc-600 @max-[30rem]/lut:hidden"
      >
        <template #file><code>.cube</code></template>
      </I18nT>
      <p v-if="model === null" class="text-xs text-zinc-700" data-testid="export-no-model">
        <!-- The line break in the template is no space: the margin keeps the link apart. -->
        <span class="mr-1 font-semibold">{{ t('app.noCorrection') }}</span>
        <button type="button" :class="LINK_BUTTON" @click="emit('goto', 'color')">
          {{ t('export.lut.gotoColor') }}
        </button>
      </p>
      <!-- The slices take the room the card has (it is as tall as the preview), as large as fits in
           width and height; they never make the card taller. With a correction the box starts from
           a basis of 6 rem rather than only a minimum height: where it gets no more than that
           (narrow windows), Chrome otherwise measures the container units against a height of 0 and
           the slices shrink to dots. In a narrow card basis and minimum are 3 rem, so that the card
           fits beside the short image there. Without one, the gray stand-ins only take the room that
           is left, so that the card with its notice is not taller than it needs to be (and are left
           out where that is too little, see style.css). -->
      <div
        class="[container-type:size]"
        :class="
          model === null
            ? 'min-h-0 flex-1'
            : 'min-h-24 flex-[1_1_6rem] @max-[30rem]/lut:min-h-12 @max-[30rem]/lut:basis-12'
        "
      >
        <LutSlices
          class="one-row:w-[min(100cqw,calc(400cqh_+_1.5rem))] two-rows:w-[min(100cqw,calc(200cqh_+_0.5rem))] cramped:hidden"
          :model="model"
          :look="sliceLook"
        />
      </div>
      <div class="flex flex-col gap-3 rounded-lg border border-zinc-300 bg-surface p-3">
        <!-- The three sizes, each with its file size and what it is for. -->
        <ChoiceChips
          variant="cards"
          :options="sizeOptions"
          :selected="String(size)"
          :disabled="model === null"
          :aria-label="t('export.lut.sizeLabel')"
          data-testid="export-size"
          @choose="exportSettings.setSize($event)"
        />
        <div class="flex items-center gap-3">
          <span
            aria-hidden="true"
            class="grid h-10 w-8 place-items-end justify-items-center rounded border-[1.5px] border-zinc-500 bg-surface pb-0.5 text-[8px] font-bold"
            >.cube</span
          >
          <div class="min-w-0 flex-1 text-sm">
            <p id="export-file-name" class="truncate font-semibold" :title="fileName">
              {{ fileName }}
            </p>
            <p class="text-xs text-zinc-500" data-testid="export-file-info">{{ fileInfo }}</p>
          </div>
          <!-- The file name stands beside the button, so it is not repeated in the button. -->
          <button
            type="button"
            class="rounded border border-emerald-700 bg-emerald-700 px-3 py-1 text-sm text-white enabled:hover:bg-emerald-800 disabled:border-zinc-300 disabled:bg-zinc-300 disabled:text-zinc-500"
            :disabled="model === null"
            aria-describedby="export-file-name"
            data-testid="export-download"
            @click="model !== null && download(model)"
          >
            {{ t('export.lut.download') }}
          </button>
        </div>
      </div>
    </article>

    <article
      class="flex min-w-0 flex-col gap-2 rounded-lg border border-zinc-300 bg-zinc-50 p-3"
      aria-labelledby="project-heading"
    >
      <h2 id="project-heading" class="text-sm font-semibold">
        {{ t('export.project.heading') }}
      </h2>
      <dl class="text-sm" data-testid="project-facts">
        <div
          v-for="fact in facts"
          :key="fact.label"
          class="flex justify-between gap-3 border-b border-dashed border-zinc-300 py-1.5 text-xs"
        >
          <dt class="text-zinc-500">{{ fact.label }}</dt>
          <dd class="text-right">{{ fact.value }}</dd>
        </div>
      </dl>
      <div class="mt-auto pt-1">
        <ProjectBar />
      </div>
    </article>
  </section>
</template>
