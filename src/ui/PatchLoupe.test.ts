// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import type { WedgeRow } from './gray-wedge';
import PatchLoupe from './PatchLoupe.vue';

const ROW: WedgeRow = {
  id: '2G',
  target: 'rgb(60, 90, 160)',
  camera: 'rgb(70, 60, 150)',
  corrected: 'rgb(62, 88, 158)',
};

function parts(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('[data-part]').map((part) => part.attributes('data-part'));
}

describe('PatchLoupe', () => {
  it('shows camera, target and corrected edge to edge, the deviations under the edges', () => {
    const wrapper = mount(PatchLoupe, {
      props: { row: ROW, deviation: { before: 6.94, after: 1.42 }, place: { top: '40px' } },
    });
    expect(wrapper.text()).toContain('Feld 2G');
    expect(parts(wrapper)).toEqual(['camera', 'target', 'corrected']);
    expect(wrapper.get('[data-part="camera"]').attributes('style')).toContain('rgb(70, 60, 150)');
    expect(wrapper.get('[data-edge="before"]').text()).toBe('ΔE 6,9');
    expect(wrapper.get('[data-edge="after"]').text()).toBe('ΔE 1,4');
    expect(wrapper.text()).toContain('KameraSollKorrigiert');
    expect(wrapper.get('[data-testid="patch-loupe"]').attributes('style')).toContain('top: 40px');
  });

  it('names what is missing without a measurement and a correction', () => {
    const wrapper = mount(PatchLoupe, {
      props: {
        row: { ...ROW, camera: null, corrected: null },
        deviation: null,
        place: { bottom: '12px' },
      },
    });
    expect(wrapper.find('[data-edge]').exists()).toBe(false);
    expect(wrapper.get('[data-part="camera"]').classes()).toContain('stripe-empty');
    expect(wrapper.get('[data-part="target"]').classes()).not.toContain('stripe-empty');
    expect(wrapper.text()).toContain('KameraNoch nicht gemessen');
    expect(wrapper.text()).toContain('KorrigiertNoch nicht berechnet');
    expect(wrapper.get('[data-testid="patch-loupe"]').attributes('style')).toContain(
      'bottom: 12px',
    );
  });

  it('compares nothing without a target, even with a report', () => {
    const wrapper = mount(PatchLoupe, {
      props: {
        row: { ...ROW, target: null },
        deviation: { before: 6.94, after: 1.42 },
        place: { top: '0px' },
      },
    });
    expect(parts(wrapper)).toEqual(['camera', 'corrected']);
    expect(wrapper.find('[data-edge]').exists()).toBe(false);
  });
});
