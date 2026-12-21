import { icon } from './icons.js';
import { t } from './i18n.js';

const STORAGE_KEY = 'sporttrack-figure';
const FIGURES = ['male', 'female'];

export function getFigure() {
  return document.documentElement.dataset.figure === 'female' ? 'female' : 'male';
}

function applyFigure(figure) {
  document.documentElement.dataset.figure = figure === 'female' ? 'female' : 'male';
  document.querySelectorAll('[data-figure-pick]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.figurePick === getFigure()));
  });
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
    <div class="segmented figure-switch" role="group" aria-label="${t('figure.label')}">
      ${FIGURES.map((figure) => `<button type="button" data-figure-pick="${figure}" aria-pressed="${figure === getFigure()}">${icon(figure)}${t(`figure.${figure}`)}</button>`).join('')}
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
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-figure-pick]');
    if (button) {
      setFigure(button.dataset.figurePick);
    }
  });
}
