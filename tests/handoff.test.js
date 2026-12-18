// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { setView, showLoading } from '../src/js/ui.js';

let intersect;
let animate;

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main>';
  animate = vi.fn(() => ({}));
  Element.prototype.animate = animate;
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) {
      intersect = (target) => callback([{ target, isIntersecting: true }], this);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

it('скелетът предава мястото си на страницата, а картите се показват при достигане', () => {
  showLoading('dashboard');
  expect(document.querySelectorAll('.skeleton .week-strip .bone')).toHaveLength(7);
  setView('<div class="card" id="first"></div><div class="card" id="second"></div>');
  const [first, second] = ['first', 'second'].map((id) => document.getElementById(id));
  const leaving = document.querySelector('.skeleton.is-leaving');
  expect(leaving.getAttribute('aria-hidden')).toBe('true');
  animate.mock.results[0].value.onfinish();
  expect(document.querySelector('.skeleton')).toBeNull();

  intersect(first);
  expect(first.classList.contains('is-waiting')).toBe(false);
  expect(second.classList.contains('is-waiting')).toBe(true);
});

it('прерисуване без зареждане не скрива нищо', () => {
  setView('<div class="card"></div>');
  expect(document.querySelector('.is-waiting')).toBeNull();
});
