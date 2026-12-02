// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import type { WedgeRow } from './gray-wedge';
import ColorTiles from './ColorTiles.vue';

const first: WedgeRow = {
  id: '1A',
  target: 'rgb(115, 82, 68)',
  camera: 'rgb(90, 60, 60)',
  corrected: 'rgb(112, 80, 66)',
};
const second: WedgeRow = { ...first, id: '1F' };

describe('ColorTiles', () => {
  it('shows a grid per card and three strips per patch: camera, target, corrected', () => {
    const wrapper = mount(ColorTiles, { props: { cards: [[first], [second]] } });
    expect(wrapper.findAll('[data-patch]').map((tile) => tile.attributes('data-patch'))).toEqual([
      '1A',
      '1F',
    ]);
    // The target between the two colors it is compared with.
    const stripes = wrapper
      .get('[data-patch="1A"]')
      .findAll('[data-stripe]')
      .map((stripe) => stripe.attributes('data-stripe'));
    expect(stripes).toEqual(['camera', 'target', 'corrected']);
    expect(wrapper.get('[data-patch="1A"] [data-stripe="camera"]').attributes('style')).toContain(
      'rgb(90, 60, 60)',
    );
    expect(wrapper.get('[data-testid="color-tiles"]').attributes('aria-label')).toBe(
      'Farbfelder: Kamera, Soll und nach der Korrektur',
    );
  });

  it('omits the target strip when there are no target colors', () => {
    const wrapper = mount(ColorTiles, {
      props: { cards: [[{ ...first, target: null }]] },
    });
    const stripes = wrapper
      .findAll('[data-stripe]')
      .map((stripe) => stripe.attributes('data-stripe'));
    expect(stripes).toEqual(['camera', 'corrected']);
    expect(wrapper.get('[data-testid="color-tiles"]').attributes('aria-label')).toBe(
      'Farbfelder: Kamera und nach der Korrektur',
    );
  });

  it('names the neutral patches as the grays of the color cards', () => {
    const wrapper = mount(ColorTiles, { props: { cards: [[first]], grays: true } });
    // In two columns, like the gray columns of the cards.
    expect(wrapper.get('[data-testid="gray-tiles"] > div').classes()).toContain('grid-cols-2');
    expect(wrapper.get('[data-testid="gray-tiles"]').attributes('aria-label')).toBe(
      'Graustufen der Farbkarten: Kamera, Soll und nach der Korrektur',
    );
    const plain = mount(ColorTiles, {
      props: { cards: [[{ ...first, target: null }]], grays: true },
    });
    expect(plain.get('[data-testid="gray-tiles"]').attributes('aria-label')).toBe(
      'Graustufen der Farbkarten: Kamera und nach der Korrektur',
    );
  });

  it('hatches a strip whose color is not there yet', () => {
    // Without a correction only the target is known; a single patch may lack its reference value.
    const wrapper = mount(ColorTiles, {
      props: {
        cards: [
          [
            { ...first, camera: null, corrected: null },
            { ...second, target: null },
          ],
        ],
      },
    });
    const empty = (patch: string) =>
      wrapper
        .get(`[data-patch="${patch}"]`)
        .findAll('[data-stripe]')
        .filter((stripe) => stripe.classes('stripe-empty'))
        .map((stripe) => stripe.attributes('data-stripe'));
    expect(empty('1A')).toEqual(['camera', 'corrected']);
    expect(empty('1F')).toEqual(['target']);
    expect(
      wrapper.get('[data-patch="1F"] [data-stripe="target"]').attributes('style'),
    ).toBeUndefined();
  });

  it('rings the marked patch and reports the patch under the pointer', async () => {
    const wrapper = mount(ColorTiles, { props: { cards: [[first, second]], marked: '1F' } });
    expect(wrapper.get('[data-patch="1F"]').classes()).toContain('outline-white');
    expect(wrapper.get('[data-patch="1A"]').classes()).not.toContain('outline-white');

    const tile = wrapper.get('[data-patch="1A"]');
    await tile.trigger('pointerenter');
    await wrapper.get('[data-testid="color-tiles"]').trigger('pointerleave');
    expect(wrapper.emitted('point')).toEqual([[{ id: '1A', element: tile.element }], [null]]);
  });
});
