import { t } from '../i18n.js';

const TABS = ['overview', 'exercises', 'categories', 'templates', 'users'];

export function adminTabs(active) {
  return `
    <nav class="filters admin-tabs" aria-label="${t('nav.admin')}">
      ${TABS.map((tab) => `<a class="chip" href="#/admin/${tab}"${tab === active ? ' aria-current="page"' : ''}>${t(`admin.tab.${tab}`)}</a>`).join('')}
    </nav>`;
}
