// Where the loupe stands in the image row: level with what the pointer is on (a patch, or an entry of
// the list of the largest deviations), from the top in the upper half of the row and from the bottom
// in the lower half, so that it stays inside the row.
export type LoupePlace = { top: string } | { bottom: string };

type Box = Pick<DOMRect, 'top' | 'bottom' | 'height'>;

export function loupePlace(target: Box, row: Box): LoupePlace {
  const middle = target.top + target.height / 2 - row.top;
  return middle <= row.height / 2
    ? { top: `${String(target.top - row.top)}px` }
    : { bottom: `${String(row.bottom - target.bottom)}px` };
}
