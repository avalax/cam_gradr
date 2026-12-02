import { describe, expect, it } from 'vitest';

import { loupePlace } from './loupe-place';

const ROW = { top: 100, bottom: 600, height: 500 };

describe('loupePlace', () => {
  it('starts level with a patch in the upper half of the row', () => {
    expect(loupePlace({ top: 180, bottom: 200, height: 20 }, ROW)).toEqual({ top: '80px' });
  });

  it('ends level with a patch in the lower half, so that it stays inside the row', () => {
    expect(loupePlace({ top: 520, bottom: 540, height: 20 }, ROW)).toEqual({ bottom: '60px' });
  });
});
