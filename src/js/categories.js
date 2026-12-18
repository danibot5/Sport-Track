import { getLang } from './i18n.js';

let categories = [
  { id: 'strength', name_bg: 'Сила', name_en: 'Strength' },
  { id: 'cardio', name_bg: 'Кардио', name_en: 'Cardio' },
  { id: 'flexibility', name_bg: 'Гъвкавост', name_en: 'Flexibility' },
  { id: 'other', name_bg: 'Друго', name_en: 'Other' }
];

export function getCategories() {
  return categories;
}

export function setCategories(list) {
  categories = list;
}

export function categoryName(id) {
  return categories.find((category) => category.id === id)?.[`name_${getLang()}`] ?? id;
}

export function categorySlug(name) {
  return String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+/, '').slice(0, 30).replace(/-+$/, '');
}
