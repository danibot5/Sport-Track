// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { glideFrames, select } from '../src/js/glide.js';

const box = (top, left, height = 40, width = 100) => ({ top, left, bottom: top + height, right: left + width });
const starts = (from, to) => Object.fromEntries(glideFrames(from, to).map(({ edge, start }) => [edge, start]));

describe('плъзгащо се балонче', () => {
  it('тръгва точно от мястото на стария избор', () => {
    expect(starts(box(200, 0), box(80, 0))).toEqual({ top: 120, right: 0, bottom: -120, left: 0 });
    expect(starts(box(0, 0, 40, 60), box(0, 90, 40, 100))).toEqual({ top: 0, right: 130, bottom: 0, left: -90 });
  });

  it('предният край е по-бърз от задния, затова се разтяга по посоката', () => {
    const easing = (from, to) => Object.fromEntries(glideFrames(from, to).map((frame) => [frame.edge, frame.easing]));
    const up = easing(box(200, 0), box(80, 0));
    const down = easing(box(80, 0), box(200, 0));
    expect(up.top).toBe(down.bottom);
    expect(up.bottom).toBe(down.top);
    expect(up.top).not.toBe(up.bottom);
  });

  it('отбелязва само избрания бутон, дори без анимация', () => {
    document.body.innerHTML = '<button aria-pressed="true"></button><button aria-pressed="false"></button>';
    const buttons = document.querySelectorAll('button');
    expect(select(buttons, buttons[1])).toBe(false);
    expect([...buttons].map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });
});
