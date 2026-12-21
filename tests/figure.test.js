// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { figureSwitch, getFigure, initFigure } from '../src/js/figure.js';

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
