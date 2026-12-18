import { createCategory, deleteCategory, fetchAdminStats, fetchCategories, fetchExercises, fetchProfiles, setUserRole, updateCategory } from '../api.js';
import { getProfile } from '../auth.js';
import { translateError } from '../errors.js';
import { formatDate, formatNumber, toIsoDate } from '../format.js';
import { t, tn } from '../i18n.js';
import { escapeHtml, renderEmpty, setBusy, setFormAlert, setView, showFieldErrors, showToast } from '../ui.js';
import { validateCategory } from '../validation.js';
import { adminTabs } from './adminTabs.js';
import { renderExercises } from './exercises.js';
import { renderPlans } from './plans.js';

const ROLE_FILTERS = ['all', 'user', 'admin'];

let userSearch = '';
let roleFilter = 'all';

function head(tab, title, text) {
  return `
    ${adminTabs(tab)}
    <div class="page-head">
      <div>
        <h1>${title}</h1>
        <p>${text}</p>
      </div>
    </div>`;
}

function statCard(label, value, note = '') {
  return `
    <div class="card">
      <p class="stat-label">${label}</p>
      <p class="stat-value">${formatNumber(value)}</p>
      ${note ? `<p class="stat-note">${note}</p>` : ''}
    </div>`;
}

async function renderOverview(isCurrent) {
  const stats = await fetchAdminStats();
  if (!isCurrent()) {
    return;
  }
  const mostSets = Math.max(1, ...stats.top_exercises.map((exercise) => exercise.sets));
  setView(`
    <section>
      ${head('overview', t('nav.admin'), t('admin.subtitle'))}
      <div class="grid grid-stats">
        ${statCard(t('admin.users'), stats.users, t('admin.activeUsers', { n: stats.active_users }))}
        ${statCard(t('nav.workouts'), stats.workouts, t('admin.recentWorkouts', { n: stats.recent_workouts }))}
        ${statCard(t('admin.tab.exercises'), stats.shared_exercises)}
        ${statCard(t('admin.tab.templates'), stats.templates)}
      </div>
      <div class="card">
        <div class="card-head"><h2>${t('admin.topExercises')}</h2></div>
        ${stats.top_exercises.length === 0
          ? `<p class="empty">${t('admin.noSets')}</p>`
          : `<ul class="list">
              ${stats.top_exercises.map((exercise) => `
                <li class="list-item">
                  <div class="list-item-main">
                    <p class="list-item-title">${escapeHtml(exercise.name)}</p>
                    <div class="progress" aria-hidden="true"><div class="progress-bar" style="width:${Math.round((exercise.sets / mostSets) * 100)}%"></div></div>
                  </div>
                  <span class="badge">${tn('plural.sets', exercise.sets)}</span>
                </li>`).join('')}
            </ul>`}
        <p class="field-hint">${t('admin.privacy')}</p>
      </div>
    </section>
  `);
}

async function renderCategories(isCurrent) {
  let [categories, exercises] = await Promise.all([fetchCategories(), fetchExercises()]);
  if (!isCurrent()) {
    return;
  }
  let editingId = null;
  const main = setView(`
    <section>
      ${head('categories', t('admin.tab.categories'), t('admin.categoriesText'))}
      <div class="grid grid-two">
        <div class="card">
          <div class="card-head"><h2 id="category-form-title"></h2></div>
          <form class="form" id="category-form" novalidate>
            <div class="alert" role="alert"></div>
            <div class="field">
              <label for="category-bg">${t('admin.nameBg')}</label>
              <input id="category-bg" name="nameBg" type="text" maxlength="30" required>
              <p class="field-error" data-error-for="nameBg"></p>
            </div>
            <div class="field">
              <label for="category-en">${t('admin.nameEn')}</label>
              <input id="category-en" name="nameEn" type="text" maxlength="30" required>
              <p class="field-error" data-error-for="nameEn"></p>
            </div>
            <div class="form-actions">
              <button class="btn" type="submit"></button>
              <button class="btn btn-ghost" type="button" data-cancel-edit>${t('common.cancel')}</button>
            </div>
          </form>
        </div>
        <div class="card"><ul class="list" id="category-list"></ul></div>
      </div>
    </section>
  `);
  const form = main.querySelector('#category-form');
  const list = main.querySelector('#category-list');
  const submit = form.querySelector('button[type="submit"]');

  function setEditing(category) {
    editingId = category?.id ?? null;
    main.querySelector('#category-form-title').textContent = t(editingId ? 'admin.editCategory' : 'admin.newCategory');
    submit.textContent = t(editingId ? 'common.saveChanges' : 'admin.addCategory');
    form.querySelector('[data-cancel-edit]').hidden = !editingId;
    showFieldErrors(form, {});
    setFormAlert(form, '');
    form.elements.nameBg.value = category?.name_bg ?? '';
    form.elements.nameEn.value = category?.name_en ?? '';
  }

  function refresh() {
    list.innerHTML = categories.map((category) => `
      <li class="list-item">
        <div class="list-item-main">
          <p class="list-item-title">${escapeHtml(category.name_bg)} / ${escapeHtml(category.name_en)}</p>
          <p class="list-item-meta">${tn('plural.exercises', exercises.filter((exercise) => !exercise.user_id && exercise.category === category.id).length)}</p>
        </div>
        <div class="item-actions">
          <button class="btn btn-ghost btn-small" type="button" data-edit="${category.id}">${t('common.edit')}</button>
          <button class="btn btn-danger btn-small" type="button" data-delete="${category.id}">${t('common.delete')}</button>
        </div>
      </li>`).join('');
  }

  form.querySelector('[data-cancel-edit]').addEventListener('click', () => setEditing(null));

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-edit], [data-delete]');
    if (!button) {
      return;
    }
    const category = categories.find((item) => item.id === (button.dataset.edit ?? button.dataset.delete));
    if (button.dataset.edit) {
      setEditing(category);
      form.elements.nameBg.focus();
      return;
    }
    if (!window.confirm(t('admin.confirmCategory', { name: category.name_bg }))) {
      return;
    }
    setBusy(button, true, t('common.deleting'));
    try {
      await deleteCategory(category.id);
      categories = await fetchCategories();
      if (editingId === category.id) {
        setEditing(null);
      }
      refresh();
      showToast(t('admin.categoryDeleted'), 'success');
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = { nameBg: form.elements.nameBg.value, nameEn: form.elements.nameEn.value };
    const { valid, errors } = validateCategory(values);
    showFieldErrors(form, errors);
    setFormAlert(form, '');
    if (!valid) {
      return;
    }
    const wasEditing = editingId;
    setBusy(submit, true, t('common.saving'));
    try {
      await (wasEditing ? updateCategory(wasEditing, values) : createCategory(values));
      categories = await fetchCategories();
      setBusy(submit, false);
      setEditing(null);
      refresh();
      showToast(t('admin.categorySaved'), 'success');
    } catch (error) {
      setBusy(submit, false);
      setFormAlert(form, translateError(error));
    }
  });

  setEditing(null);
  refresh();
}

async function renderUsers(isCurrent) {
  const profiles = await fetchProfiles();
  if (!isCurrent()) {
    return;
  }
  const main = setView(`
    <section>
      ${head('users', t('admin.tab.users'), t('admin.usersText'))}
      <div class="card">
        <div class="field search-field">
          <label for="user-search">${t('admin.searchUser')}</label>
          <input id="user-search" type="search" value="${escapeHtml(userSearch)}">
        </div>
        <div class="filters" role="group" aria-label="${t('admin.roleFilter')}">
          ${ROLE_FILTERS.map((role) => `<button class="chip" type="button" data-role-filter="${role}" aria-pressed="${role === roleFilter}">${role === 'all' ? t('common.all') : t(`role.${role}`)}</button>`).join('')}
        </div>
        <div id="user-list" aria-live="polite"></div>
      </div>
    </section>
  `);
  const list = main.querySelector('#user-list');

  function refresh() {
    const query = userSearch.trim().toLowerCase();
    const visible = profiles.filter((profile) =>
      (roleFilter === 'all' || profile.role === roleFilter) && profile.display_name.toLowerCase().includes(query));
    list.innerHTML = visible.length === 0
      ? renderEmpty(t('admin.noUsers'))
      : `<ul class="list">
          ${visible.map((profile) => `
            <li class="list-item">
              <div class="list-item-main">
                <p class="list-item-title">${escapeHtml(profile.display_name)}</p>
                <p class="list-item-meta">${t('admin.since', { date: formatDate(toIsoDate(new Date(profile.created_at))) })}</p>
              </div>
              <span class="badge${profile.role === 'admin' ? ' badge-primary' : ''}">${t(`role.${profile.role}`)}</span>
              ${profile.id === getProfile().id
                ? `<span class="list-item-meta">${t('admin.you')}</span>`
                : `<button class="btn btn-ghost btn-small" type="button" data-user="${profile.id}">${t(profile.role === 'admin' ? 'admin.removeAdmin' : 'admin.makeAdmin')}</button>`}
            </li>`).join('')}
        </ul>`;
  }

  main.querySelector('#user-search').addEventListener('input', (event) => {
    userSearch = event.target.value;
    refresh();
  });

  main.querySelectorAll('[data-role-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      roleFilter = chip.dataset.roleFilter;
      main.querySelectorAll('[data-role-filter]').forEach((other) => other.setAttribute('aria-pressed', String(other === chip)));
      refresh();
    });
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-user]');
    if (!button) {
      return;
    }
    const profile = profiles.find((item) => item.id === button.dataset.user);
    const role = profile.role === 'admin' ? 'user' : 'admin';
    if (!window.confirm(t('admin.confirmRole', { name: profile.display_name, role: t(`role.${role}`) }))) {
      return;
    }
    setBusy(button, true, t('common.saving'));
    try {
      await setUserRole(profile.id, role);
      profile.role = role;
      refresh();
      showToast(t('admin.roleSaved'), 'success');
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });

  refresh();
}

export async function renderAdmin({ params = [], isCurrent }) {
  if (getProfile()?.role !== 'admin') {
    setView(`<section>${renderEmpty(t('admin.forbidden'), `<a class="btn" href="#/dashboard">${t('nav.dashboard')}</a>`)}</section>`);
    return;
  }
  const [tab, ...rest] = params;
  if (tab === 'exercises') {
    await renderExercises({ isCurrent, shared: true });
  } else if (tab === 'templates') {
    await renderPlans({ params: rest, isCurrent, shared: true });
  } else if (tab === 'categories') {
    await renderCategories(isCurrent);
  } else if (tab === 'users') {
    await renderUsers(isCurrent);
  } else {
    await renderOverview(isCurrent);
  }
}
