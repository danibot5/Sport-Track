import { glide, measure } from '../glide.js';
import { t } from '../i18n.js';

const TABS = ['overview', 'exercises', 'categories', 'templates', 'users'];

let shown = -1;

export function adminTabs(active) {
  return `
    <nav class="filters admin-tabs" aria-label="${t('nav.admin')}">
      ${TABS.map((tab) => `<a class="chip" href="#/admin/${tab}"${tab === active ? ' aria-current="page"' : ''}>${t(`admin.tab.${tab}`)}</a>`).join('')}
    </nav>`;
}

export function slideTabs() {
  const tabs = [...document.querySelectorAll('.admin-tabs a')];
  const active = tabs.findIndex((tab) => tab.matches('[aria-current="page"]'));
  if (shown !== active) {
    glide(measure(tabs[shown]), tabs[active]);
  }
  shown = active;
}
