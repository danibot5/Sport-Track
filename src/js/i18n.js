import bg from './lang/bg.js';
import en from './lang/en.js';
import content from './lang/content.js';

export const TRANSLATIONS = { bg, en };

const LOCALES = { bg: 'bg-BG', en: 'en-GB' };
const STORAGE_KEY = 'sporttrack-lang';
const TO_EN = new Map(content);
const TO_BG = new Map(content.map(([bgText, enText]) => [enText, bgText]));
const TEXT_FIELDS = ['name', 'title', 'description', 'notes'];

function readStoredLang() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

let currentLang = TRANSLATIONS[readStoredLang()] ? readStoredLang() : 'bg';

export function getLang() {
  return currentLang;
}

export function getLocale() {
  return LOCALES[currentLang];
}

export function t(key, params = {}) {
  const text = TRANSLATIONS[currentLang][key] ?? TRANSLATIONS.bg[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match));
}

export function steady(key, params = {}) {
  const otherLang = currentLang === 'bg' ? 'en' : 'bg';
  const values = (lang) => (typeof params === 'function' ? params(lang) : params);
  const other = values(otherLang);
  const alt = (TRANSLATIONS[otherLang][key] ?? '').replace(/\{(\w+)\}/g, (match, name) => (name in other ? other[name] : match));
  return `<span class="steady"><span>${t(key, values(currentLang))}</span><span class="steady-alt" aria-hidden="true">${alt}</span></span>`;
}

export function steadyN(key, count) {
  return steady(`${key}.${count === 1 ? 'one' : 'many'}`, { n: count });
}

export function tn(key, count) {
  return t(`${key}.${count === 1 ? 'one' : 'many'}`, { n: count });
}

export function tx(text) {
  return (currentLang === 'en' ? TO_EN : TO_BG).get(text) ?? text;
}

export function txOther(text) {
  return (currentLang === 'en' ? TO_BG : TO_EN).get(text) ?? text;
}

export function mentions(text, words) {
  const texts = [text, txOther(text)].map((value) => value.toLowerCase());
  return words.some((word) => word && texts.some((value) => value.includes(word.toLowerCase())));
}

export function bothLangs(key) {
  return [TRANSLATIONS.bg[key], TRANSLATIONS.en[key]];
}

export function canonical(text) {
  return TO_BG.get(text) ?? text;
}

export function localize(data) {
  if (Array.isArray(data)) {
    data.forEach(localize);
  } else if (data && typeof data === 'object') {
    Object.entries(data).forEach(([key, value]) => {
      if (typeof value === 'string' && TEXT_FIELDS.includes(key)) {
        data[key] = tx(value);
      } else {
        localize(value);
      }
    });
  }
  return data;
}

export function translate(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-alt]').forEach((node) => {
    node.textContent = TRANSLATIONS[currentLang === 'bg' ? 'en' : 'bg'][node.dataset.i18nAlt] ?? '';
  });
  root.querySelectorAll('[data-i18n-label]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    if (node.title) {
      node.title = t(node.dataset.i18nLabel);
    }
  });
}

export function setLang(lang) {
  currentLang = TRANSLATIONS[lang] ? lang : 'bg';
  document.documentElement.lang = currentLang;
  try {
    localStorage.setItem(STORAGE_KEY, currentLang);
  } catch {
    return;
  }
}
