import { icon } from './icons.js';
import { t } from './i18n.js';

const STORAGE_KEY = 'sporttrack-theme';
const THEME_COLORS = { light: '#2f6bed', dark: '#0b1020' };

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

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  updateThemeToggles();
}

export function setTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Без localStorage темата важи само до презареждане.
  }
  applyTheme(theme);
}

export function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

function toggleContent(theme) {
  return theme === 'dark'
    ? { image: icon('sun'), label: t('theme.toLight') }
    : { image: icon('moon'), label: t('theme.toDark') };
}

export function themeToggle() {
  const { image, label } = toggleContent(getTheme());
  return `<button class="btn btn-ghost btn-small theme-toggle" type="button" data-theme-toggle aria-label="${label}" title="${label}">${image}</button>`;
}

export function updateThemeToggles() {
  const { image, label } = toggleContent(getTheme());
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.innerHTML = image;
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
  });
}

export function initTheme() {
  applyTheme(getTheme());
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!readStoredTheme()) applyTheme(systemTheme());
  });
}
