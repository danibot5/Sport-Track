// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { figureSwitch, getFigure, initFigure, isSpinning, spinToggle } from '../src/js/figure.js';

const pressed = () => [...document.querySelectorAll('[aria-pressed="true"]')].map((button) => button.dataset.figurePick);

it('по подразбиране е мъжката фигура, а изборът сменя всички превключватели и се запомня', () => {
  localStorage.setItem('sporttrack-figure', 'nope');
  initFigure();
  expect(getFigure()).toBe('male');
  document.body.innerHTML = figureSwitch() + figureSwitch();
  expect(pressed()).toEqual(['male', 'male']);
  document.querySelector('[data-figure-pick="female"]').click();
  expect(getFigure()).toBe('female');
  expect(pressed()).toEqual(['female', 'female']);
  expect(localStorage.getItem('sporttrack-figure')).toBe('female');
  expect(figureSwitch()).toContain('data-figure-pick="female" aria-pressed="true"');
});

it('превключвателят за въртене спира и пуска 3D анимациите навсякъде и се запомня', () => {
  expect(isSpinning()).toBe(true);
  document.body.innerHTML = spinToggle() + spinToggle();
  document.querySelector('[data-spin]').click();
  expect(isSpinning()).toBe(false);
  expect(document.documentElement.dataset.rotation).toBe('off');
  expect([...document.querySelectorAll('[data-spin]')].map((button) => button.getAttribute('aria-checked'))).toEqual(['false', 'false']);
  expect(localStorage.getItem('sporttrack-spin')).toBe('off');
  document.querySelector('[data-spin]').click();
  expect(isSpinning()).toBe(true);
});
