// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { setView, showLoading } from '../src/js/ui.js';

let intersect;
let animate;

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main>';
  localStorage.clear();
  window.location.hash = '#/goals';
  Range.prototype.getClientRects = () => [];
  animate = vi.fn(() => ({ finished: Promise.resolve() }));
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

it('скелетът предава мястото си на страницата, а картите се показват при достигане', async () => {
  showLoading('dashboard');
  expect(document.querySelectorAll('.skeleton .week-strip .bone')).toHaveLength(7);
  setView('<div class="card" id="first"></div><div class="card" id="second"></div>');
  const [first, second] = ['first', 'second'].map((id) => document.getElementById(id));
  const leaving = document.querySelector('.skeleton.is-leaving');
  expect(leaving.getAttribute('aria-hidden')).toBe('true');
  await vi.waitFor(() => expect(document.querySelector('.skeleton')).toBeNull());

  intersect(first);
  expect(first.classList.contains('is-waiting')).toBe(false);
  expect(second.classList.contains('is-waiting')).toBe(true);
});

it('второто зареждане рисува скелета по мерките на вече показаната страница', async () => {
  const box = { left: 40, top: 100, right: 340, bottom: 180, width: 300, height: 80 };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return this.id === 'main' ? { left: 0, top: 0 } : box;
  });
  showLoading('goals');
  expect(document.querySelector('.traced')).toBeNull();
  setView('<section><div class="card"><button>Име</button></div></section>');
  await vi.waitFor(() => expect(document.querySelector('.skeleton')).toBeNull());

  showLoading('goals');
  const pieces = [...document.querySelectorAll('.traced > *')];
  expect(pieces.map((node) => node.className)).toEqual(['card', 'bone']);
  expect(pieces[1].style).toMatchObject({ left: '40px', top: '100px', width: '300px', height: '80px' });
  expect(localStorage.getItem('sporttrack-shapes')).not.toContain('Име');

  setView('<section><div class="card"></div></section>');
  expect(document.querySelector('.skeleton.in-place')).not.toBeNull();
  expect(document.querySelector('.is-waiting')).toBeNull();

  showLoading('goals');
  window.innerWidth += 100;
  showLoading('goals');
  expect(document.querySelector('.traced')).toBeNull();
  vi.restoreAllMocks();
});

it('прерисуване без зареждане не скрива нищо', () => {
  setView('<div class="card"></div>');
  expect(document.querySelector('.is-waiting')).toBeNull();
});
