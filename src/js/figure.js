import { icon } from './icons.js';
import { steady, t } from './i18n.js';

const STORAGE_KEY = 'sporttrack-figure';
const FIGURES = ['male', 'female'];
const SPIN_KEY = 'sporttrack-spin';

export function getFigure() {
  return document.documentElement.dataset.figure === 'female' ? 'female' : 'male';
}

function applyFigure(figure) {
  document.documentElement.dataset.figure = figure === 'female' ? 'female' : 'male';
  document.querySelectorAll('[data-figure-pick]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.figurePick === getFigure()));
  });
}

function applySpin(on) {
  document.documentElement.dataset.rotation = on ? 'on' : 'off';
  document.querySelectorAll('[data-spin]').forEach((button) => button.setAttribute('aria-checked', String(on)));
}

export function isSpinning() {
  return document.documentElement.dataset.rotation !== 'off';
}

export function spinToggle() {
  return `<button type="button" class="spin-toggle" role="switch" aria-checked="${isSpinning()}" data-spin>${steady('spin.label')}<span class="spin-track"></span></button>`;
}

export function setFigure(figure) {
  applyFigure(figure);
  try {
    localStorage.setItem(STORAGE_KEY, getFigure());
  } catch (error) {
    console.warn('Figure', error);
  }
}

export function figureSwitch() {
  return `
    <div class="figure-tools">
      <div class="segmented figure-switch" role="group" aria-label="${t('figure.label')}">
        ${FIGURES.map((figure) => `<button type="button" data-figure-pick="${figure}" aria-pressed="${figure === getFigure()}">${icon(figure)}${t(`figure.${figure}`)}</button>`).join('')}
      </div>
      ${spinToggle()}
    </div>`;
}

export function initFigure() {
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Figure', error);
  }
  applyFigure(stored);
  let spin = null;
  try {
    spin = localStorage.getItem(SPIN_KEY);
  } catch (error) {
    console.warn('Figure', error);
  }
  applySpin(spin !== 'off');
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-figure-pick]');
    if (button) {
      setFigure(button.dataset.figurePick);
    }
    if (event.target.closest('[data-spin]')) {
      applySpin(!isSpinning());
      try {
        localStorage.setItem(SPIN_KEY, isSpinning() ? 'on' : 'off');
      } catch (error) {
        console.warn('Figure', error);
      }
    }
  });
}
