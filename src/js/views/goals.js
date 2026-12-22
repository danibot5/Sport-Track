import { createGoal, deleteGoal, fetchExercises, fetchGoals, fetchWorkouts, setGoalCompleted, updateGoal } from '../api.js';
import { loadSummary } from '../algorithm.js';
import { translateError } from '../errors.js';
import { select } from '../glide.js';
import { formatDate, formatNumber, toIsoDate } from '../format.js';
import { bothLangs, mentions, steady, t, tn, txOther } from '../i18n.js';
import { icon } from '../icons.js';
import { bestWeightFor, goalCurrentValue, goalProgress, goalSuggestions } from '../stats.js';
import { ask, escapeHtml, moreMenu, setBusy, setFormAlert, setView, showFieldErrors, showToast, steadyText } from '../ui.js';
import { progressRing } from '../graphics.js';
import { algo } from '../algoInspector.js';
import { goalSteps } from '../algoExamples.js';
import { validateGoal } from '../validation.js';

const FILTERS = ['all', 'active', 'completed'];
const KINDS = { workouts_per_week: 'calendar', exercise_weight: 'dumbbell', weekly_volume: 'stack', custom: 'flag' };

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

function isWeekly(goal) {
  return goal.goal_type === 'workouts_per_week' || goal.goal_type === 'weekly_volume';
}

export function goalStatus(goal, week, workouts) {
  const best = bestWeightFor(goal, workouts);
  const current = goalCurrentValue(goal, week.workouts, week.volume, best);
  const progress = goalProgress(goal, week.workouts, week.volume, best);
  if (goal.completed) {
    return { progress, reached: false, text: '' };
  }
  if (current === null) {
    return { progress, reached: false, text: steady('goals.track.custom') };
  }
  const left = Math.round((Number(goal.target_value) - current) * 100) / 100;
  const reached = left <= 0;
  const values = { done: formatNumber(current), value: goalTarget(goal), left: formatNumber(left) };
  if (isWeekly(goal)) {
    return { progress, reached, text: steady(reached ? 'goals.weekDone' : current > 0 ? 'goals.weekLeft' : 'goals.weekNone', values) };
  }
  if (reached) {
    return { progress, reached, text: steady('goals.recordDone', values) };
  }
  return { progress, reached, text: steady(best > 0 ? 'goals.recordLeft' : 'goals.recordNone', values) };
}

export function goalDue(goal) {
  const late = !goal.completed && goal.due_date < toIsoDate(new Date());
  return steady(late ? 'goals.overdue' : 'dash.due', { date: formatDate(goal.due_date) });
}

function autoTitle(type, value, exerciseName = '') {
  if (type === 'workouts_per_week') {
    return t('goals.auto.workouts', { workouts: tn('plural.workouts', Number(value)) });
  }
  if (type === 'weekly_volume') {
    return t('goals.auto.volume', { n: formatNumber(value) });
  }
  return type === 'exercise_weight' ? t('goals.auto.weight', { exercise: exerciseName, n: formatNumber(value) }).slice(0, 80) : '';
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
  const status = goalStatus(goal, week, workouts);
  const exercise = exercises.find((item) => item.id === goal.exercise_id);
  const kind = exercise ? exercise.name : t(`goalType.${goal.goal_type}`);
  const meta = mentions(goal.title, exercise ? [kind, txOther(kind)] : bothLangs(`goalType.${goal.goal_type}`)) ? [] : [escapeHtml(kind)];
  if (goal.completed || goal.goal_type === 'custom') {
    meta.push(t('dash.target', { value: goalTarget(goal) }));
  }
  if (goal.due_date) {
    meta.push(goalDue(goal));
  }
  const readyThisWeek = status.reached && isWeekly(goal);
  const badge = goal.completed || readyThisWeek ? 'success' : 'primary';
  const badgeText = goal.completed ? t('goals.completed') : readyThisWeek ? t('goals.weekBadge') : t('goals.active');
  const toggleText = steady(goal.completed ? 'goals.reopen' : isWeekly(goal) ? 'goals.finish' : 'goals.complete');
  const prominent = !goal.completed && (goal.goal_type === 'custom' || (status.reached && !readyThisWeek));
  return `
    <li class="list-item goal-item">
      ${progressRing(status.progress, t('dash.goalProgress'), 64, algo('goalProgress', goalSteps(goal, week, workouts)))}
      <div class="list-item-main">
        <div class="goal-head">
          <p class="list-item-title">${steadyText(goal.title)}</p>
          <span class="badge badge-${badge}">${badgeText}</span>
        </div>
        ${meta.length ? `<p class="list-item-meta">${meta.join(' · ')}</p>` : ''}
        ${status.text ? `<p class="stat-note">${status.text}</p>` : ''}
        <div class="item-actions">
          <button class="btn${prominent ? '' : ' btn-ghost'} btn-small" type="button" data-toggle="${goal.id}">${toggleText}</button>
          ${moreMenu([{ label: t('common.edit'), attrs: `data-edit="${goal.id}"` }, { label: t('common.delete'), attrs: `data-delete="${goal.id}"`, danger: true }])}
        </div>
      </div>
    </li>`;
}

export async function renderGoals({ isCurrent }) {
  let [goals, workouts, exercises] = await Promise.all([fetchGoals(), fetchWorkouts(), fetchExercises()]);
  if (!isCurrent()) {
    return;
  }
  const { current: week, previous } = loadSummary(workouts);
  const context = { week, workouts, exercises };

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.goals')}</h1>
          <p>${steady('goals.subtitle')}</p>
        </div>
        <button class="btn" type="button" data-open-form>${steady('goals.new')}</button>
      </div>

      <div class="grid grid-two">
        <div class="card" id="goal-form-card">
          <div class="card-head"><h2 id="goal-form-title">${t('goals.new')}</h2></div>
          <form class="form" id="goal-form" novalidate>
            <div class="alert" role="alert"></div>
            <fieldset class="goal-kinds">
              <legend>${t('goals.kindQuestion')}</legend>
              ${Object.entries(KINDS).map(([type, image], index) => `
                <label class="goal-kind">
                  <input type="radio" name="goalType" value="${type}"${index === 0 ? ' checked' : ''}>
                  ${icon(image)}
                  <span><strong>${t(`goals.kind.${type}`)}</strong><small>${t(`goals.example.${type}`)}</small></span>
                </label>`).join('')}
            </fieldset>
            <div class="field" id="goal-title-field">
              <label for="goal-title"></label>
              <input id="goal-title" name="title" type="text" maxlength="80">
              <p class="field-error" data-error-for="title"></p>
            </div>
            <div class="field" id="goal-exercise-field">
              <label for="goal-exercise">${t('goals.askExercise')}</label>
              <select id="goal-exercise" name="exerciseId">
                <option value="">${t('goals.chooseExercise')}</option>
                ${exercises.filter((exercise) => exercise.uses_weight !== false || goals.some((goal) => goal.exercise_id === exercise.id)).map((exercise) => `<option value="${exercise.id}">${escapeHtml(exercise.name)}</option>`).join('')}
              </select>
              <p class="field-error" data-error-for="exerciseId"></p>
            </div>
            <div class="field" id="goal-target-field">
              <label for="goal-target"></label>
              <div class="goal-amount">
                <input id="goal-target" name="targetValue" type="number" inputmode="decimal" min="0" step="any" aria-describedby="goal-help">
                <span id="goal-unit-text"></span>
                <input name="unit" type="text" maxlength="20" aria-label="${t('goals.unit')}" placeholder="km">
              </div>
              <div class="goal-suggestions" role="group" aria-label="${t('goals.suggestions')}"></div>
              <p class="field-hint" id="goal-help"></p>
              <p class="field-error" data-error-for="targetValue"></p>
              <p class="field-error" data-error-for="unit"></p>
            </div>
            <div class="field" id="goal-due-field">
              <label for="goal-due">${t('goals.dueDate')}</label>
              <input id="goal-due" name="dueDate" type="date">
              <p class="field-error" data-error-for="dueDate"></p>
            </div>
            <div class="goal-preview" aria-live="polite"></div>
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

  const part = (name) => form.querySelector(`#goal-${name}`);

  function readForm() {
    const goalType = form.elements.goalType.value;
    const exercise = exercises.find((item) => item.id === form.elements.exerciseId.value);
    const targetValue = form.elements.targetValue.value;
    const record = goalType === 'exercise_weight' && exercise ? bestWeightFor({ goal_type: goalType, exercise_id: exercise.id }, workouts) : 0;
    const suggested = Number(targetValue) > 0 && (goalType !== 'exercise_weight' || exercise) ? autoTitle(goalType, targetValue, exercise?.name) : '';
    return { goalType, exercise, targetValue, record, suggested };
  }

  function updatePreview() {
    const { goalType, suggested } = readForm();
    const title = goalType === 'custom' ? form.elements.title.value.trim() : suggested;
    const due = form.elements.dueDate.value;
    if (goalType !== 'custom') {
      form.elements.title.placeholder = suggested;
    }
    form.querySelector('.goal-preview').innerHTML = title
      ? `<p>${t('goals.preview')} <strong>${escapeHtml(title)}</strong>${due ? `, ${t('goals.until', { date: formatDate(due) })}` : ''}</p><p class="stat-note">${t(`goals.track.${goalType}`)}</p>`
      : '';
  }

  function helpText({ goalType, exercise, record }) {
    if (goalType === 'workouts_per_week') {
      return t('goals.help.workouts', { last: previous.workouts });
    }
    if (goalType === 'weekly_volume') {
      return t('goals.help.volume', { last: formatNumber(previous.volume) });
    }
    if (goalType === 'custom') {
      return t('goals.help.custom');
    }
    if (!exercise) {
      return t('goals.help.pickExercise');
    }
    return record > 0 ? t('goals.help.record', { record: formatNumber(record) }) : t('goals.help.noRecord');
  }

  function updateFields() {
    const state = readForm();
    const { goalType, record } = state;
    const custom = goalType === 'custom';
    const workoutGoal = goalType === 'workouts_per_week';
    part('title-field').querySelector('label').textContent = custom ? t('goals.askTitle') : t('goals.titleOptional');
    if (custom) {
      form.elements.title.placeholder = t('goals.titleExample');
      part('exercise-field').before(part('title-field'));
    } else {
      part('due-field').after(part('title-field'));
    }
    part('exercise-field').hidden = goalType !== 'exercise_weight';
    part('target-field').querySelector('label').textContent = t(`goals.ask.${goalType}`);
    part('unit-text').textContent = workoutGoal ? t('goals.timesPerWeek') : 'kg';
    part('unit-text').hidden = custom;
    form.elements.unit.hidden = !custom;
    part('help').textContent = helpText(state);
    form.querySelector('.goal-suggestions').innerHTML = goalSuggestions(goalType, { volume: previous.volume || week.volume, record })
      .map((value) => `<button class="chip" type="button" data-suggest="${value}">${formatNumber(value)}${workoutGoal ? '' : ' kg'}</button>`).join('');
    updatePreview();
  }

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
      const exerciseName = exercises.find((item) => item.id === goal.exercise_id)?.name;
      form.elements.title.value = goal.title === autoTitle(goal.goal_type, goal.target_value, exerciseName) ? '' : goal.title;
      form.elements.goalType.value = goal.goal_type;
      form.elements.exerciseId.value = goal.exercise_id ?? '';
      form.elements.targetValue.value = goal.target_value;
      form.elements.unit.value = goal.unit;
      form.elements.dueDate.value = goal.due_date ?? '';
    }
    updateFields();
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
    form.querySelector('[name="goalType"]').focus();
  });

  form.addEventListener('input', ({ target }) => {
    showFieldErrors(form, {});
    if (target.name === 'goalType') {
      form.elements.targetValue.value = '';
    }
    if (target.name === 'goalType' || target.name === 'exerciseId') {
      updateFields();
    } else {
      updatePreview();
    }
  });

  form.addEventListener('click', (event) => {
    const suggestion = event.target.closest('[data-suggest]');
    if (suggestion) {
      form.elements.targetValue.value = suggestion.dataset.suggest;
      showFieldErrors(form, {});
      updatePreview();
    }
  });

  main.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      filter = chip.dataset.filter;
      select(main.querySelectorAll('[data-filter]'), chip);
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
      form.elements.targetValue.focus();
      return;
    }
    if (button.dataset.delete && !await ask(t('goals.confirmDelete', { name: goal.title }))) {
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
    const { goalType, record, suggested } = readForm();
    const edited = goals.find((goal) => goal.id === editingId);
    const values = {
      title: form.elements.title.value.trim() || suggested,
      goalType,
      exerciseId: form.elements.exerciseId.value,
      targetValue: form.elements.targetValue.value,
      unit: goalType === 'custom' ? form.elements.unit.value : goalUnit({ goal_type: goalType }),
      dueDate: form.elements.dueDate.value
    };
    const { valid, errors } = validateGoal({ ...values, record: edited?.completed ? 0 : record, savedDue: edited?.due_date ?? '' });
    if (goalType !== 'custom' && !values.title) {
      delete errors.title;
    }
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
