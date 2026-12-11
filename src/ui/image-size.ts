import type { Stills } from '../camera/camera-store';
import type { Resolution } from '../camera/types';

// Width of the image: as wide as the height that fits on one screen with everything around it allows
// (width = height × aspect ratio; --image-chrome in style.css is everything but the image). The image
// block takes it as its width with `max-w-full`, so that a narrow window still shrinks it to its
// track.
export function imageWidth(aspect: number): string {
  return `calc((100vh - var(--image-chrome)) * ${String(aspect)})`;
}

// The columns of a tab with a camera image: the image with its side column, then the text. The first
// column is as wide as the image row needs and no wider, so that on a wide but short window image,
// side column and text stay together and the text column takes the free room up to the right edge;
// on a narrow or tall window the first column shrinks to the room there is and the image fills its
// track. Side column (--side-column in style.css) and text column share at least 32 rem: what the
// side column takes, the text column gives up, so that the image keeps its size.
export const TAB_COLUMNS =
  'lg:grid lg:grid-cols-[minmax(0,max-content)_minmax(calc(32rem_-_var(--side-column)),1fr)] lg:items-start lg:gap-6';

// The frame of the image area on the tabs with a camera image, and of its invisible copy that gives
// the export the same height and width; its width is imageWidth. In the dark appearance the image
// lies on its own surface with an edge; the band above the image sits flush at its top, as the bands
// of the side columns do. In the light one the top edge is there too, but transparent, so that in both
// the band starts and ends with the bands of the side columns below their edge.
export const IMAGE_BLOCK =
  'min-w-0 max-w-full border-t border-transparent dark:rounded-lg dark:border dark:border-zinc-400 dark:bg-zinc-100 dark:px-2.5 dark:pb-2.5';

// The image and the column beside it, as one grid on every tab with a camera image. The column
// follows the image right away: the row is as wide as the image (TAB_COLUMNS), and the export puts its
// project card at the same place. The row places the popups of its column over the image.
export const IMAGE_ROW =
  'relative grid grid-cols-[minmax(0,1fr)_var(--side-column)] items-stretch gap-x-3';

// At most as wide as the image column of IMAGE_ROW (the row less its side column and the gap), for
// what lies under the row but belongs to the image. It lies outside the row, because the popups of
// the side column take the height of the row.
export const IMAGE_COLUMN_MAX_WIDTH = 'max-w-[calc(100%_-_var(--side-column)_-_0.75rem)]';

// The band above the image: its corners follow the edge of the dark surface.
export const IMAGE_BAND = 'rounded-t dark:rounded-t-[7px]';

// Aspect ratio of the image area while there is no image to take it from.
const DEFAULT_ASPECT = 16 / 9;

// What the preview shows, worked out without the preview (the export takes its height from it). It
// has an image with a correction and a source: the live image, its own still image or, while the
// camera is off, the one of the color cards; that image also gives the aspect ratio. `still` says
// that the source is a still image, so that the sides are named after it.
export function previewImage(input: {
  corrected: boolean;
  live: boolean;
  stills: Stills;
  actual: Resolution | null;
}): { shown: boolean; aspect: number; still: boolean } {
  const source = input.live ? input.actual : (input.stills.preview ?? input.stills.color ?? null);
  return {
    shown: input.corrected && source !== null,
    aspect: source === null ? DEFAULT_ASPECT : source.width / source.height,
    still: !input.live && source !== null,
  };
}
