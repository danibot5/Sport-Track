import { createExercise, deleteExercise, fetchCategories, fetchExercises, fetchWorkouts, updateExercise } from '../api.js';
import { exerciseSessions } from '../algorithm.js';
import { sparkline, trendValues } from '../graphics.js';
import { algo } from '../algoInspector.js';
import { recordSteps } from '../algoExamples.js';
import { getUser } from '../auth.js';
import { translateError } from '../errors.js';
import { categoryName, getCategories } from '../categories.js';
import { figureSwitch } from '../figure.js';
import { getLocale, t } from '../i18n.js';
import { muscleFigure, MUSCLES } from '../muscles.js';
import { escapeHtml, setBusy, setFormAlert, setView, showFieldErrors, showToast } from '../ui.js';
import { validateExercise } from '../validation.js';
import { adminTabs } from './adminTabs.js';
import { renderExerciseDetail } from './exercise.js';

let filter = 'all';
let search = '';
let muscleFilter = null;
let editingId = null;
let formOpen = false;

export function filterByMuscle(name) {
  muscleFilter = name;
  filter = 'all';
  search = '';
}

window.addEventListener('hashchange', () => {
  editingId = null;
  formOpen = false;
});

function sortByName(list) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, getLocale()));
}

function filterLabel(id) {
  if (id === 'all') {
    return t('common.all');
  }
  if (id === 'mine') {
    return t('ex.mine');
  }
  return escapeHtml(categoryName(id));
}

function applyFilter(exercises) {
  const query = search.trim().toLowerCase();
  const byMuscle = exercises.filter((exercise) =>
    (!muscleFilter || (exercise.muscles ?? []).includes(muscleFilter)) && exercise.name.toLowerCase().includes(query));
  if (filter === 'all') {
    return byMuscle;
  }
  if (filter === 'mine') {
    return byMuscle.filter((exercise) => exercise.user_id);
  }
  return byMuscle.filter((exercise) => exercise.category === filter);
}

function renderMuscleFilter() {
  return `
    ${figureSwitch()}
    ${muscleFigure(muscleFilter ? [muscleFilter] : [], {}, true)}
    <p class="muscle-filter-state">
      ${muscleFilter
        ? `<strong>${t(`muscle.${muscleFilter}`)}</strong> <button class="btn btn-ghost btn-small" type="button" data-clear-muscle>${t('ex.clearMuscle')}</button>`
        : t('ex.pickMuscle')}
    </p>`;
}

function renderList(exercises, workouts, ownerId) {
  if (exercises.length === 0) {
    return `<p class="empty">${t('ex.empty')}</p>`;
  }
  return `
    <ul class="list">
      ${exercises.map((exercise) => {
        const muscles = exercise.muscles ?? [];
        return `
        <li class="list-item exercise-item">
          ${muscleFigure(muscles)}
          <div class="list-item-main">
            <a class="list-item-title" href="#/exercises/${exercise.id}">${escapeHtml(exercise.name)}</a>
            <p class="list-item-meta">
              ${escapeHtml(categoryName(exercise.category))} · ${exercise.uses_weight ? t('ex.withWeight') : t('ex.noWeight')}
            </p>
            ${muscles.length ? `<p class="list-item-meta">${t('ex.muscles', { list: muscles.map((muscle) => t(`muscle.${muscle}`)).join(', ') })}</p>` : ''}
          </div>
          ${(() => {
            const sessions = exerciseSessions(workouts, exercise.id);
            const line = sparkline(trendValues(sessions));
            return line ? `<span class="spark-wrap"${algo('records', recordSteps(sessions))}>${line}</span>` : '';
          })()}
          ${exercise.user_id === ownerId
            ? `<div class="item-actions">
                <button class="btn btn-ghost btn-small" type="button" data-edit="${exercise.id}">${t('common.edit')}</button>
                <button class="btn btn-danger btn-small" type="button" data-delete="${exercise.id}" data-name="${escapeHtml(exercise.name)}">${t('common.delete')}</button>
              </div>`
            : `<span class="badge">${t('ex.shared')}</span>`}
        </li>`;
      }).join('')}
    </ul>`;
}

export async function renderExercises({ params = [], isCurrent, shared = false }) {
  if (params[0]) {
    await renderExerciseDetail(params[0], isCurrent);
    return;
  }
  let [exercises, workouts] = await Promise.all([fetchExercises(), shared ? [] : fetchWorkouts(), fetchCategories()]);
  if (!isCurrent()) {
    return;
  }
  const ownerId = shared ? null : getUser().id;
  if (shared) {
    exercises = exercises.filter((exercise) => !exercise.user_id);
  }
  const categoryIds = getCategories().map((category) => category.id);
  const filters = ['all', ...(shared ? [] : ['mine']), ...categoryIds];
  if (!filters.includes(filter)) {
    filter = 'all';
  }

  const main = setView(`
    <section>
      ${shared ? adminTabs('exercises') : ''}
      <div class="page-head">
        <div>
          <h1>${t(shared ? 'admin.tab.exercises' : 'nav.exercises')}</h1>
          <p>${t(shared ? 'admin.exercisesText' : 'ex.subtitle')}</p>
        </div>
        <button class="btn" type="button" data-open-form>${t('ex.new')}</button>
      </div>

      <div class="grid grid-two">
        <div class="card" id="exercise-form-card">
          <div class="card-head"><h2 id="exercise-form-title">${t('ex.new')}</h2></div>
          <form class="form" id="exercise-form" novalidate>
            <div class="alert" role="alert"></div>
            <div class="field">
              <label for="exercise-name">${t('ex.name')}</label>
              <input id="exercise-name" name="name" type="text" maxlength="60" required>
              <p class="field-error" data-error-for="name"></p>
            </div>
            <div class="field">
              <label for="exercise-category">${t('ex.category')}</label>
              <select id="exercise-category" name="category" required>
                ${categoryIds.map((id) => `<option value="${id}">${escapeHtml(categoryName(id))}</option>`).join('')}
              </select>
              <p class="field-error" data-error-for="category"></p>
            </div>
            <label class="checkbox">
              <input name="usesWeight" type="checkbox" checked>
              ${t('ex.usesWeight')}
            </label>
            <fieldset class="muscle-picker">
              <legend>${t('ex.musclesLabel')}</legend>
              ${muscleFigure()}
              <div class="filters">
                ${MUSCLES.map((muscle) => `<label class="chip"><input class="visually-hidden" type="checkbox" name="muscle-${muscle}">${t(`muscle.${muscle}`)}</label>`).join('')}
              </div>
              <style>${MUSCLES.map((muscle) => `.muscle-picker:has([name="muscle-${muscle}"]:checked) [data-muscle="${muscle}"]`).join(',')}{fill:var(--muscle-on);animation:muscle-pulse 1.8s ease-in-out infinite}</style>
            </fieldset>
            <div class="form-actions">
              <button class="btn" type="submit">${t('ex.add')}</button>
              <button class="btn btn-ghost" type="button" data-cancel-edit>${t('common.cancel')}</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-head">
            <h2>${t('ex.library')}</h2>
            <span class="badge" id="exercise-count"></span>
          </div>
          <div class="field search-field">
            <label for="exercise-search">${t('ex.search')}</label>
            <input id="exercise-search" type="search" value="${escapeHtml(search)}">
          </div>
          <div class="filters" role="group" aria-label="${t('ex.filterLabel')}">
            ${filters.map((id) => `<button class="chip" type="button" data-filter="${id}" aria-pressed="${id === filter}">${filterLabel(id)}</button>`).join('')}
          </div>
          <div class="library-layout">
            <div class="muscle-filter" id="muscle-filter" role="group" aria-label="${t('ex.muscleFilter')}">${renderMuscleFilter()}</div>
            <div id="exercise-list"></div>
          </div>
        </div>
      </div>
    </section>
  `);

  const listContainer = main.querySelector('#exercise-list');
  const countBadge = main.querySelector('#exercise-count');
  const form = main.querySelector('#exercise-form');
  const formTitle = main.querySelector('#exercise-form-title');
  const submitButton = form.querySelector('button[type="submit"]');
  const cancelButton = form.querySelector('[data-cancel-edit]');
  const formCard = main.querySelector('#exercise-form-card');
  const openButton = main.querySelector('[data-open-form]');

  function showForm(open) {
    formOpen = open;
    formCard.hidden = !open;
    openButton.hidden = open;
  }

  function setEditing(exercise) {
    editingId = exercise?.id ?? null;
    formTitle.textContent = editingId ? t('ex.edit') : t('ex.new');
    submitButton.textContent = editingId ? t('common.saveChanges') : t('ex.add');
    if (editingId) {
      showForm(true);
    }
    showFieldErrors(form, {});
    setFormAlert(form, '');
    if (exercise) {
      form.elements.name.value = exercise.name;
      form.elements.category.value = exercise.category;
      form.elements.usesWeight.checked = exercise.uses_weight;
      MUSCLES.forEach((muscle) => {
        form.elements[`muscle-${muscle}`].checked = (exercise.muscles ?? []).includes(muscle);
      });
      form.elements.name.focus();
    } else {
      form.reset();
    }
  }

  cancelButton.addEventListener('click', () => {
    setEditing(null);
    showForm(false);
  });

  openButton.addEventListener('click', () => {
    setEditing(null);
    showForm(true);
    form.elements.name.focus();
  });

  function refreshList() {
    const visible = applyFilter(exercises);
    listContainer.innerHTML = renderList(visible, workouts, ownerId);
    countBadge.textContent = t('ex.count', { n: visible.length });
  }

  main.querySelector('#exercise-search').addEventListener('input', (event) => {
    search = event.target.value;
    refreshList();
  });

  const muscleBox = main.querySelector('#muscle-filter');
  function pickMuscle(name) {
    muscleFilter = name === muscleFilter ? null : name;
    muscleBox.innerHTML = renderMuscleFilter();
    refreshList();
    muscleBox.querySelector(name && muscleFilter ? `[data-muscle="${muscleFilter}"]` : '[data-muscle]')?.focus();
  }
  muscleBox.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear-muscle]')) {
      pickMuscle(null);
      return;
    }
    const muscle = event.target.closest('[data-muscle]');
    if (muscle) {
      pickMuscle(muscle.dataset.muscle);
    }
  });
  muscleBox.addEventListener('keydown', (event) => {
    const muscle = event.target.closest('[data-muscle]');
    if (muscle && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      pickMuscle(muscle.dataset.muscle);
    }
  });

  main.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      filter = chip.dataset.filter;
      main.querySelectorAll('[data-filter]').forEach((other) => {
        other.setAttribute('aria-pressed', String(other === chip));
      });
      refreshList();
    });
  });

  listContainer.addEventListener('click', async (event) => {
    const editButton = event.target.closest('[data-edit]');
    if (editButton) {
      setEditing(exercises.find((exercise) => exercise.id === editButton.dataset.edit));
      return;
    }
    const button = event.target.closest('[data-delete]');
    if (!button) {
      return;
    }
    if (!window.confirm(t('ex.confirmDelete', { name: button.dataset.name }))) {
      return;
    }
    setBusy(button, true, t('common.deleting'));
    try {
      await deleteExercise(button.dataset.delete);
      exercises = exercises.filter((exercise) => exercise.id !== button.dataset.delete);
      if (editingId === button.dataset.delete) {
        setEditing(null);
      }
      refreshList();
      showToast(t('ex.deleted'), 'success');
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = {
      name: form.elements.name.value,
      category: form.elements.category.value,
      usesWeight: form.elements.usesWeight.checked,
      muscles: MUSCLES.filter((muscle) => form.elements[`muscle-${muscle}`].checked)
    };
    const takenNames = exercises.filter((exercise) => exercise.id !== editingId).map((exercise) => exercise.name);
    const { valid, errors } = validateExercise(values, takenNames);
    showFieldErrors(form, errors);
    setFormAlert(form, '');
    if (!valid) {
      return;
    }
    const wasEditing = Boolean(editingId);
    setBusy(submitButton, true, t('common.saving'));
    try {
      if (wasEditing) {
        const updated = await updateExercise(editingId, values);
        exercises = sortByName(exercises.map((exercise) => (exercise.id === updated.id ? updated : exercise)));
      } else {
        const created = await createExercise(values, ownerId);
        exercises = sortByName([...exercises, created]);
      }
      setBusy(submitButton, false);
      setEditing(null);
      showForm(false);
      refreshList();
      showToast(wasEditing ? t('ex.updated') : t('ex.added'), 'success');
    } catch (error) {
      setBusy(submitButton, false);
      setFormAlert(form, translateError(error));
    }
  });

  const keepOpen = formOpen;
  setEditing(exercises.find((exercise) => exercise.id === editingId) ?? null);
  showForm(keepOpen || Boolean(editingId));
  refreshList();
}
