import { createGoal, deleteGoal, fetchExercises, fetchGoals, fetchWorkouts, setGoalCompleted, updateGoal } from '../api.js';
import { loadSummary } from '../algorithm.js';
import { translateError } from '../errors.js';
import { formatDate, formatNumber, GOAL_TYPES } from '../format.js';
import { t } from '../i18n.js';
import { bestWeightFor, goalCurrentValue, goalProgress } from '../stats.js';
import { escapeHtml, setBusy, setFormAlert, setView, showFieldErrors, showToast } from '../ui.js';
import { validateGoal } from '../validation.js';

const FILTERS = ['all', 'active', 'completed'];

let filter = 'all';
let editingId = null;
let formOpen = false;

window.addEventListener('hashchange', () => {
  editingId = null;
  formOpen = false;
});

export function goalUnit(goal) {
  if (goal.goal_type === 'workouts_per_week') {
    return t('unit.workouts');
  }
  if (goal.goal_type === 'weekly_volume' || goal.goal_type === 'exercise_weight') {
    return 'kg';
  }
  return goal.unit;
}

export function goalTarget(goal) {
  return `${formatNumber(goal.target_value)} ${escapeHtml(goalUnit(goal))}`;
}

function applyFilter(goals) {
  if (filter === 'active') {
    return goals.filter((goal) => !goal.completed);
  }
  if (filter === 'completed') {
    return goals.filter((goal) => goal.completed);
  }
  return goals;
}

function renderGoal(goal, { week, workouts, exercises }) {
  const best = bestWeightFor(goal, workouts);
  const progress = goalProgress(goal, week.workouts, week.volume, best);
  const current = goalCurrentValue(goal, week.workouts, week.volume, best);
  const exercise = exercises.find((item) => item.id === goal.exercise_id);
  const meta = [exercise ? exercise.name : t(`goalType.${goal.goal_type}`), t('dash.target', { value: goalTarget(goal) })];
  if (goal.due_date) {
    meta.push(t('dash.due', { date: formatDate(goal.due_date) }));
  }
  return `
    <li class="list-item goal-item">
      <div class="list-item-main">
        <div class="goal-head">
          <p class="list-item-title">${escapeHtml(goal.title)}</p>
          ${goal.completed
            ? `<span class="badge badge-success">${t('goals.completed')}</span>`
            : `<span class="badge badge-primary">${t('goals.active')}</span>`}
        </div>
        <p class="list-item-meta">${meta.join(' · ')}</p>
        ${progress === null ? '' : `
          <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="${t('dash.goalProgress')}">
            <div class="progress-bar" style="width: ${progress}%"></div>
          </div>`}
        ${goal.completed || current === null ? '' : `
          <p class="stat-note">${t(goal.goal_type === 'exercise_weight' ? 'goals.recordProgress' : 'dash.weekProgress', { done: formatNumber(current), value: goalTarget(goal), percent: progress })}</p>`}
        <div class="item-actions">
          <button class="btn btn-small" type="button" data-toggle="${goal.id}">${goal.completed ? t('goals.reopen') : t('goals.complete')}</button>
          <button class="btn btn-ghost btn-small" type="button" data-edit="${goal.id}">${t('common.edit')}</button>
          <button class="btn btn-danger btn-small" type="button" data-delete="${goal.id}">${t('common.delete')}</button>
        </div>
      </div>
    </li>`;
}

export async function renderGoals({ isCurrent }) {
  let [goals, workouts, exercises] = await Promise.all([fetchGoals(), fetchWorkouts(), fetchExercises()]);
  if (!isCurrent()) {
    return;
  }
  const week = loadSummary(workouts).current;
  const context = { week, workouts, exercises };

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.goals')}</h1>
          <p>${t('goals.subtitle')}</p>
        </div>
        <button class="btn" type="button" data-open-form>${t('goals.new')}</button>
      </div>

      <div class="grid grid-two">
        <div class="card" id="goal-form-card">
          <div class="card-head"><h2 id="goal-form-title">${t('goals.new')}</h2></div>
          <form class="form" id="goal-form" novalidate>
            <div class="alert" role="alert"></div>
            <div class="field">
              <label for="goal-title">${t('goals.title')}</label>
              <input id="goal-title" name="title" type="text" maxlength="80" required>
              <p class="field-error" data-error-for="title"></p>
            </div>
            <div class="field">
              <label for="goal-type">${t('goals.type')}</label>
              <select id="goal-type" name="goalType" aria-describedby="goal-type-hint">
                ${GOAL_TYPES.map((type) => `<option value="${type}">${t(`goalType.${type}`)}</option>`).join('')}
              </select>
              <p class="field-hint" id="goal-type-hint">${t('goals.typeHint')}</p>
              <p class="field-error" data-error-for="goalType"></p>
            </div>
            <div class="field goal-exercise-field">
              <label for="goal-exercise">${t('wo.exercise')}</label>
              <select id="goal-exercise" name="exerciseId">
                <option value="">${t('goals.chooseExercise')}</option>
                ${exercises.map((exercise) => `<option value="${exercise.id}">${escapeHtml(exercise.name)}</option>`).join('')}
              </select>
              <p class="field-error" data-error-for="exerciseId"></p>
            </div>
            <div class="field">
              <label for="goal-target">${t('goals.targetValue')}</label>
              <input id="goal-target" name="targetValue" type="number" inputmode="decimal" min="0.01" step="0.01" required>
              <p class="field-error" data-error-for="targetValue"></p>
            </div>
            <div class="field goal-unit-field">
              <label for="goal-unit">${t('goals.unit')}</label>
              <input id="goal-unit" name="unit" type="text" maxlength="20">
              <p class="field-error" data-error-for="unit"></p>
            </div>
            <div class="field">
              <label for="goal-due">${t('goals.dueDate')}</label>
              <input id="goal-due" name="dueDate" type="date">
              <p class="field-error" data-error-for="dueDate"></p>
            </div>
            <div class="form-actions">
              <button class="btn" type="submit">${t('goals.add')}</button>
              <button class="btn btn-ghost" type="button" data-cancel-edit>${t('common.cancel')}</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-head">
            <h2>${t('goals.list')}</h2>
            <span class="badge" id="goal-count"></span>
          </div>
          <div class="filters" role="group" aria-label="${t('goals.filterLabel')}">
            ${FILTERS.map((id) => `<button class="chip" type="button" data-filter="${id}" aria-pressed="${id === filter}">${t(`goals.filter.${id}`)}</button>`).join('')}
          </div>
          <div id="goal-list"></div>
        </div>
      </div>
    </section>
  `);

  const listContainer = main.querySelector('#goal-list');
  const countBadge = main.querySelector('#goal-count');
  const form = main.querySelector('#goal-form');
  const formTitle = main.querySelector('#goal-form-title');
  const submitButton = form.querySelector('button[type="submit"]');
  const cancelButton = form.querySelector('[data-cancel-edit]');
  const formCard = main.querySelector('#goal-form-card');
  const openButton = main.querySelector('[data-open-form]');

  function showForm(open) {
    formOpen = open;
    formCard.hidden = !open;
    openButton.hidden = open;
  }

  function refreshList() {
    const visible = applyFilter(goals);
    listContainer.innerHTML = visible.length === 0
      ? `<p class="empty">${goals.length === 0 ? t('goals.empty') : t('goals.emptyFilter')}</p>`
      : `<ul class="list">${visible.map((goal) => renderGoal(goal, context)).join('')}</ul>`;
    countBadge.textContent = t('ex.count', { n: visible.length });
  }

  function setEditing(goal) {
    editingId = goal?.id ?? null;
    formTitle.textContent = editingId ? t('goals.edit') : t('goals.new');
    submitButton.textContent = editingId ? t('common.saveChanges') : t('goals.add');
    if (editingId) {
      showForm(true);
    }
    showFieldErrors(form, {});
    setFormAlert(form, '');
    form.reset();
    if (goal) {
      form.elements.title.value = goal.title;
      form.elements.goalType.value = goal.goal_type;
      form.elements.exerciseId.value = goal.exercise_id ?? '';
      form.elements.targetValue.value = goal.target_value;
      form.elements.unit.value = goal.unit;
      form.elements.dueDate.value = goal.due_date ?? '';
    }
  }

  async function reload() {
    goals = await fetchGoals();
    refreshList();
  }

  cancelButton.addEventListener('click', () => {
    setEditing(null);
    showForm(false);
  });

  openButton.addEventListener('click', () => {
    setEditing(null);
    showForm(true);
    form.elements.title.focus();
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
    const button = event.target.closest('[data-edit], [data-toggle], [data-delete]');
    if (!button) {
      return;
    }
    const goal = goals.find((item) => item.id === (button.dataset.edit ?? button.dataset.toggle ?? button.dataset.delete));
    if (!goal) {
      return;
    }
    if (button.dataset.edit) {
      setEditing(goal);
      form.elements.title.focus();
      return;
    }
    if (button.dataset.delete && !window.confirm(t('goals.confirmDelete', { name: goal.title }))) {
      return;
    }
    setBusy(button, true);
    try {
      if (button.dataset.delete) {
        await deleteGoal(goal.id);
        if (editingId === goal.id) {
          setEditing(null);
        }
        showToast(t('goals.deleted'), 'success');
      } else {
        await setGoalCompleted(goal.id, !goal.completed);
        showToast(goal.completed ? t('goals.reopened') : t('goals.markedDone'), 'success');
      }
      await reload();
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const goalType = form.elements.goalType.value;
    const values = {
      title: form.elements.title.value,
      goalType,
      exerciseId: form.elements.exerciseId.value,
      targetValue: form.elements.targetValue.value,
      unit: goalType === 'custom' ? form.elements.unit.value : goalUnit({ goal_type: goalType }),
      dueDate: form.elements.dueDate.value
    };
    const { valid, errors } = validateGoal(values);
    showFieldErrors(form, errors);
    setFormAlert(form, '');
    if (!valid) {
      return;
    }
    const wasEditing = Boolean(editingId);
    setBusy(submitButton, true, t('common.saving'));
    try {
      if (wasEditing) {
        await updateGoal(editingId, values);
      } else {
        await createGoal(values);
      }
      setBusy(submitButton, false);
      setEditing(null);
      showForm(false);
      showToast(wasEditing ? t('goals.updated') : t('goals.added'), 'success');
      await reload();
    } catch (error) {
      setBusy(submitButton, false);
      setFormAlert(form, translateError(error));
    }
  });

  const keepOpen = formOpen;
  const editing = goals.find((goal) => goal.id === editingId);
  setEditing(editing ?? null);
  showForm(keepOpen || Boolean(editing) || goals.length === 0);
  refreshList();
}
