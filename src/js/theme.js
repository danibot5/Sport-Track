import { icon } from './icons.js';
import { t } from './i18n.js';

const STORAGE_KEY = 'sporttrack-theme';
const THEME_COLORS = { light: '#2160e8', dark: '#0b1020' };

function readStoredTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Ако потребителят не е избрал тема, следваме настройката на системата.
export function getTheme() {
  const stored = readStoredTheme();
  return stored === 'light' || stored === 'dark' ? stored : systemTheme();
}

function pressTheme(theme) {
  document.querySelectorAll('[data-theme-pick]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.themePick === theme));
  });
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  pressTheme(theme);
}

let swaps = 0;
let fading = null;

export function crossFade(update) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return null;
  }
  const transition = document.startViewTransition(update);
  transition.ready.catch(() => {});
  fading = transition;
  transition.finished.finally(() => fading === transition && (fading = null));
  return transition;
}

export function setTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Без localStorage темата важи само до презареждане.
  }
  const root = document.documentElement;
  if (theme === root.dataset.theme) {
    return;
  }
  const swap = ++swaps;
  pressTheme(theme);
  root.classList.add('theme-swap');
  const transition = crossFade(() => applyTheme(theme));
  if (!transition) {
    applyTheme(theme);
  }
  (transition?.finished ?? Promise.resolve()).finally(() => swap === swaps && root.classList.remove('theme-swap'));
}

export function themeSwitch() {
  return `
    <div class="segmented" role="group" aria-label="${t('theme.label')}" data-i18n-label="theme.label">
      ${Object.entries({ light: 'sun', dark: 'moon' }).map(([theme, image]) => `<button type="button" data-theme-pick="${theme}" aria-pressed="${theme === getTheme()}" aria-label="${t(`theme.${theme}`)}" title="${t(`theme.${theme}`)}" data-i18n-label="theme.${theme}">${icon(image)}</button>`).join('')}
    </div>`;
}

export function initTheme() {
  applyTheme(getTheme());
  document.addEventListener('click', (event) => {
    if (fading && event.target === document.documentElement) {
      const { clientX, clientY } = event;
      fading.skipTransition();
      fading.finished.finally(() => document.elementFromPoint(clientX, clientY)?.closest('a, button, input, select, textarea, label, summary, [tabindex]')?.click());
    }
  }, true);
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!readStoredTheme()) applyTheme(systemTheme());
  });
}
