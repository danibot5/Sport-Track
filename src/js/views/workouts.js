import { createWorkout, deleteWorkout, fetchExercises, fetchGoals, fetchPlan, fetchPlans, fetchWorkout, fetchWorkouts, setGoalCompleted, updateWorkout } from '../api.js';
import { exerciseSessions, findNewRecords, nextStep, workoutVolume } from '../algorithm.js';
import { translateError } from '../errors.js';
import { exerciseOptions, numberField, readRows, renumberRows, showRowErrors, uid } from '../formRows.js';
import { addDays, formatDate, formatNumber, formatWeekRange, formatWeekday, parseIsoDate, toIsoDate } from '../format.js';
import { t, tn, steady } from '../i18n.js';
import { icon } from '../icons.js';
import { muscleCard, musclesUsed } from '../muscles.js';
import { navigate } from '../router.js';
import { filterWorkouts, groupByWeek, nextStepText, reachedExerciseGoals, recordValue, setCount, setsSummary, workoutLoad, workoutPlans } from '../stats.js';
import { restTimer, startRest } from '../timer.js';
import { getUser } from '../auth.js';
import { celebrate } from '../celebrate.js';
import { algo } from '../algoInspector.js';
import { namedResults, nextSteps, volumeSteps, weekSteps } from '../algoExamples.js';
import { ask, escapeHtml, moreMenu, renderEmpty, setBusy, setFormAlert, setView, showFieldErrors, showToast } from '../ui.js';
import { MAX_WORKOUT_SETS, MIN_DATE, validateWorkout, validateWorkoutSet } from '../validation.js';

// Незаписаните промени във формата остават при смяна на езика (екранът се изчертава отново).
let draft = null;
const DRAFT_KEY = 'sporttrack-draft';
const DRAFT_HOURS = 12;

function storeDraft(value) {
  draft = value;
  try {
    if (value) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...value, user: getUser()?.id, savedAt: Date.now() }));
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  } catch {
    return;
  }
}

export function storedDraft(key, now = Date.now()) {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return saved?.key === key && saved.user === getUser()?.id && now - saved.savedAt < DRAFT_HOURS * 3600000 ? { key, values: saved.values } : null;
  } catch {
    return null;
  }
}

export function liveRecord(history, date, set) {
  const item = { exercise_id: set.exerciseId, repetitions: set.repetitions, weight_kg: set.weightKg, duration_minutes: set.durationMinutes };
  return set.exerciseId ? findNewRecords(history, { id: 'live', workout_date: date, workout_items: [item] })[0] ?? null : null;
}

// Търсенето и избраният план остават при смяна на езика и при връщане към списъка.
const WEEKS_PAGE = 6;
const listFilter = { query: '', planId: '', weeks: WEEKS_PAGE };

function describeSet(item) {
  const parts = [];
  if (item.repetitions !== null) {
    parts.push(t('unit.reps', { n: item.repetitions }));
  }
  if (item.weight_kg !== null && Number(item.weight_kg) > 0) {
    parts.push(`${formatNumber(item.weight_kg)} kg`);
  }
  if (item.duration_minutes !== null) {
    parts.push(t('unit.minutes', { n: item.duration_minutes }));
  }
  return parts.join(' × ') || '—';
}

function groupByExercise(items) {
  const groups = new Map();
  items.forEach((item) => {
    const key = item.exercise?.id ?? 'unknown';
    if (!groups.has(key)) {
      groups.set(key, { id: item.exercise?.id, name: item.exercise?.name ?? t('wo.unknownExercise'), sets: [] });
    }
    groups.get(key).sets.push(item);
  });
  return [...groups.values()];
}

function renderLogRow(workout, exercises) {
  const date = parseIsoDate(workout.workout_date);
  return `
    <li>
      <a class="list-item list-link log-row" href="#/workouts/${workout.id}">
        <span class="log-date" aria-hidden="true">
          <span class="log-day">${date.getDate()}</span>
          <span class="log-weekday">${formatWeekday(date)}</span>
        </span>
        <span class="list-item-main">
          <span class="list-item-title">${escapeHtml(workout.title)}</span>
          <span class="list-item-meta"><span class="visually-hidden">${formatDate(workout.workout_date)}, </span>${tn('plural.sets', setCount(workout))}</span>
        </span>
        <span class="log-side">
          ${workout.plan && workout.plan.name.trim().toLowerCase() !== workout.title.trim().toLowerCase() ? `<span class="badge">${escapeHtml(workout.plan.name)}</span>` : ''}
          <span class="log-volume"${algo('volume', volumeSteps(workout, exercises))}>${workoutLoad(workout)}</span>
        </span>
      </a>
    </li>`;
}

function renderWeekGroup(group, exercises) {
  const start = parseIsoDate(group.weekStart);
  const volume = group.workouts.reduce((sum, workout) => sum + workoutVolume(workout), 0);
  return `
    <section class="card week-group">
      <div class="week-group-head">
        <h2>${formatWeekRange(start, addDays(start, 6))}</h2>
        <p class="week-group-stats"${algo('weeklyLoad', weekSteps(group.workouts))}>
          <span>${tn('plural.workouts', group.workouts.length)}</span>
          ${volume > 0 ? `<span>${formatNumber(volume)} kg</span>` : ''}
        </p>
      </div>
      <ul class="list">${group.workouts.map((workout) => renderLogRow(workout, exercises)).join('')}</ul>
    </section>`;
}

function renderFilters(workouts) {
  const plans = workoutPlans(workouts);
  const withoutPlan = workouts.some((workout) => !workout.plan_id);
  const option = (value, label) => `<option value="${escapeHtml(value)}"${value === listFilter.planId ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  return `
    <div class="card workout-filters" role="search">
      <div class="field">
        <label for="workout-search">${t('wo.search')}</label>
        <input id="workout-search" type="search" autocomplete="off" value="${escapeHtml(listFilter.query)}">
      </div>
      <div class="field">
        <label for="workout-plan-filter">${t('wo.plan')}</label>
        <select id="workout-plan-filter">
          ${option('', t('wo.allPlans'))}
          ${plans.map((plan) => option(plan.id, plan.name)).join('')}
          ${withoutPlan ? option('none', t('wo.noPlan')) : ''}
        </select>
      </div>
      <p class="workout-filter-count" id="workout-count" aria-live="polite"></p>
    </div>`;
}

function renderFilteredList(workouts, exercises) {
  const visible = filterWorkouts(workouts, listFilter);
  if (visible.length === 0) {
    return renderEmpty(t('wo.noResults'), `<button class="btn btn-ghost" type="button" data-clear-filters>${t('wo.clearFilters')}</button>`);
  }
  // Групираме едва след филтъра, затова седмица без съвпадения изобщо не се показва.
  const groups = groupByWeek(visible);
  const more = groups.length > listFilter.weeks
    ? `<button class="btn btn-ghost show-more" type="button" data-show-more>${t('wo.showMore')}</button>`
    : '';
  return groups.slice(0, listFilter.weeks).map((group) => renderWeekGroup(group, exercises)).join('') + more;
}

async function renderWorkoutList(isCurrent) {
  const [workouts, exercises] = await Promise.all([fetchWorkouts(), fetchExercises()]);
  if (!isCurrent()) {
    return;
  }
  // Ако избраният план вече няма тренировки (например е изтрит), връщаме „Всички планове“.
  const planIds = new Set(workouts.map((workout) => workout.plan_id ?? 'none'));
  if (listFilter.planId && !planIds.has(listFilter.planId)) {
    listFilter.planId = '';
  }
  const listHtml = workouts.length === 0
    ? renderEmpty(t('dash.noWorkouts'), `<a class="btn" href="#/workouts/new">${t('wo.new')}</a>`)
    : `${renderFilters(workouts)}<div id="workout-list">${renderFilteredList(workouts, exercises)}</div>`;

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.workouts')}</h1>
          <p>${steady('wo.subtitle')}</p>
        </div>
        <a class="btn" href="#/workouts/new">${steady('wo.new')}</a>
      </div>
      ${listHtml}
    </section>
  `);

  const search = main.querySelector('#workout-search');
  if (!search) {
    return;
  }
  const planSelect = main.querySelector('#workout-plan-filter');
  const list = main.querySelector('#workout-list');
  const count = main.querySelector('#workout-count');

  function refresh() {
    list.innerHTML = renderFilteredList(workouts, exercises);
    const filtered = listFilter.query.trim() !== '' || listFilter.planId !== '';
    count.textContent = filtered
      ? t('wo.shown', { n: filterWorkouts(workouts, listFilter).length, total: workouts.length })
      : '';
  }

  search.addEventListener('input', () => {
    listFilter.query = search.value;
    listFilter.weeks = WEEKS_PAGE;
    refresh();
  });
  planSelect.addEventListener('change', () => {
    listFilter.planId = planSelect.value;
    listFilter.weeks = WEEKS_PAGE;
    refresh();
  });
  list.addEventListener('click', (event) => {
    if (event.target.closest('[data-show-more]')) {
      listFilter.weeks += WEEKS_PAGE;
      refresh();
      return;
    }
    if (!event.target.closest('[data-clear-filters]')) {
      return;
    }
    listFilter.query = '';
    listFilter.planId = '';
    search.value = '';
    planSelect.value = '';
    refresh();
    search.focus();
  });
  refresh();
}

function notFound(message) {
  setView(`
    <section>
      <a class="back-link" href="#/workouts">${icon('back')}${t('wo.back')}</a>
      ${renderEmpty(message)}
    </section>
  `);
}

async function renderWorkoutDetail(id, isCurrent) {
  const workout = await fetchWorkout(id);
  if (!isCurrent()) {
    return;
  }
  if (!workout) {
    notFound(t('wo.notFound'));
    return;
  }
  const groups = groupByExercise(workout.workout_items);
  const muscles = musclesUsed(workout.workout_items);
  const planLink = workout.plan && workout.plan_id
    ? `<span>${t('wo.byPlan', { name: `<a href="#/plans/${workout.plan_id}">${escapeHtml(workout.plan.name)}</a>` })}</span>`
    : '';

  const main = setView(`
    <section>
      <a class="back-link" href="#/workouts">${icon('back')}${t('wo.back')}</a>
      <div class="page-head">
        <div>
          <h1>${escapeHtml(workout.title)}</h1>
          <p class="detail-meta">
            <span>${formatDate(workout.workout_date)}</span>
            ${planLink}
            <span${algo('volume', volumeSteps(workout))}>${t('wo.volume', { n: formatNumber(workoutVolume(workout)) })}</span>
            ${workout.rpe ? `<span>${t('wo.rpeValue', { n: workout.rpe })}</span>` : ''}
          </p>
        </div>
        <div class="item-actions">
          <a class="btn" href="#/workouts/repeat/${workout.id}">${t('wo.repeat')}</a>
          <a class="btn btn-ghost" href="#/workouts/${workout.id}/edit">${t('common.edit')}</a>
          ${moreMenu([{ label: t('common.delete'), attrs: 'data-delete-workout', danger: true }])}
        </div>
      </div>
      <div class="detail-layout">
        <div class="detail-main">
          ${groups.length === 0 ? renderEmpty(t('wo.noSets')) : ''}
          ${groups.map((group) => `
            <div class="card">
              <div class="card-head">
                <h2>${group.id ? `<a href="#/exercises/${group.id}">${escapeHtml(group.name)}</a>` : escapeHtml(group.name)}</h2>
                <span class="badge">${tn('plural.sets', group.sets.length)}</span>
              </div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th scope="col">${t('wo.set')}</th><th scope="col">${t('wo.performance')}</th></tr></thead>
                  <tbody>
                    ${group.sets.map((item) => `<tr><td>${item.set_number}</td><td>${describeSet(item)}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>`).join('')}
        </div>
        <aside class="detail-aside">
          ${muscleCard(muscles)}
          ${workout.notes ? `<div class="card"><div class="card-head"><h2>${t('wo.notesTitle')}</h2></div><p class="notes">${escapeHtml(workout.notes)}</p></div>` : ''}
        </aside>
      </div>
    </section>
  `);

  const deleteButton = main.querySelector('[data-delete-workout]');
  deleteButton.addEventListener('click', async () => {
    if (!await ask(t('wo.confirmDelete', { name: workout.title }))) {
      return;
    }
    setBusy(deleteButton, true, t('common.deleting'));
    try {
      await deleteWorkout(workout.id);
      showToast(t('wo.deleted'), 'success');
      navigate('workouts');
    } catch (error) {
      setBusy(deleteButton, false);
      showToast(translateError(error), 'error');
    }
  });
}

function setsFromPlan(plan) {
  return plan.plan_items
    .flatMap((item) =>
      Array.from({ length: item.target_sets }, () => ({
        exerciseId: item.exercise?.id ?? '',
        repetitions: item.target_reps ?? '',
        weightKg: item.target_weight_kg ?? '',
        durationMinutes: item.target_duration_minutes ?? ''
      }))
    )
    .slice(0, MAX_WORKOUT_SETS);
}

async function afterSave(saved, current, { exercises, history, goals }) {
  const records = findNewRecords(history, {
    id: saved.id,
    workout_date: current.workoutDate,
    workout_items: current.sets.map((set) => ({ exercise_id: set.exerciseId, repetitions: set.repetitions, weight_kg: set.weightKg, duration_minutes: set.durationMinutes }))
  });
  celebrate(records.slice(0, 3).map((record) => {
    const exercise = exercises.find((item) => item.id === record.exerciseId);
    return {
      name: exercise?.name ?? '',
      value: recordValue(record.key, record.value),
      previous: record.previous ? recordValue(record.key, record.previous) : '',
      muscles: exercise?.muscles ?? []
    };
  }));
  const savedWorkout = {
    id: saved.id,
    workout_date: current.workoutDate,
    workout_items: current.sets.map((set) => ({ exercise_id: set.exerciseId, repetitions: set.repetitions, weight_kg: set.weightKg, duration_minutes: set.durationMinutes }))
  };
  for (const goal of reachedExerciseGoals(goals, [...history, savedWorkout])) {
    try {
      await setGoalCompleted(goal.id, true);
      showToast(t('goals.reached', { title: goal.title }), 'success');
    } catch (error) {
      showToast(translateError(error), 'error');
    }
  }
}

export async function logPlan(plan, context) {
  const current = { title: plan.name, workoutDate: toIsoDate(new Date()), planId: plan.id, notes: '', rpe: '', sets: setsFromPlan(plan) };
  if (!validateWorkout(current).valid) {
    return null;
  }
  const saved = await createWorkout(current);
  await afterSave(saved, current, context);
  return saved;
}

function setsFromWorkout(workout) {
  return workout.workout_items.map((item) => ({
    exerciseId: item.exercise?.id ?? '',
    repetitions: item.repetitions ?? '',
    weightKg: item.weight_kg ?? '',
    durationMinutes: item.duration_minutes ?? ''
  }));
}

function setRow(set, exercises, live = false) {
  const selectId = uid('set-exercise');
  const done = live && set.done === '1';
  const check = live
    ? `<button class="btn btn-small set-check" type="button" data-done aria-pressed="${done}">${icon('check')}<span>${t('wo.done')}</span></button><input type="hidden" data-field="done" value="${done ? '1' : ''}">`
    : '';
  return `
    <div class="row-editor-row${done ? ' is-done' : ''}" data-row>
      <span class="row-number" data-row-number aria-hidden="true"></span>
      <div class="field row-editor-wide">
        <label for="${selectId}">${t('wo.exercise')}</label>
        <select id="${selectId}" data-field="exerciseId">${exerciseOptions(exercises, set.exerciseId)}</select>
      </div>
      ${numberField({ field: 'repetitions', label: t('wo.reps'), value: set.repetitions })}
      ${numberField({ field: 'weightKg', label: t('wo.weight'), value: set.weightKg, step: '0.25' })}
      ${numberField({ field: 'durationMinutes', label: t('wo.minutes'), value: set.durationMinutes })}
      ${check}
      <button class="btn btn-ghost btn-small row-remove" type="button" data-remove-row>${icon('close')}</button>
      <p class="field-error row-error" data-row-error></p>
      <p class="set-record" data-record hidden></p>
    </div>`;
}

function setReady(set) {
  return Boolean(set?.exerciseId) && validateWorkoutSet(set).valid;
}

function markDone(row, done) {
  row.classList.toggle('is-done', done);
  row.querySelector('[data-done]').setAttribute('aria-pressed', String(done));
  row.querySelector('[data-field="done"]').value = done ? '1' : '';
}

function readWorkoutForm(form, rows) {
  return {
    title: form.elements.title.value,
    workoutDate: form.elements.workoutDate.value,
    planId: form.elements.planId.value,
    notes: form.elements.notes.value,
    rpe: form.elements.rpe.value,
    sets: readRows(rows)
  };
}

function lastSession(history, exerciseId, date) {
  return exerciseSessions(history.filter((item) => !date || item.workout_date <= date), exerciseId).at(-1);
}

function renderLastTime(ids, exercises, history, date) {
  if (ids.length === 0) {
    return '';
  }
  return `
    <h2>${t('last.title')}</h2>
    <p class="stat-note">${t('last.explain')}</p>
    <ul class="list">
      ${ids.map((id) => {
        const exercise = exercises.find((item) => item.id === id);
        const session = lastSession(history, id, date);
        const step = nextStepText(nextStep(session));
        return `
          <li class="last-item">
            <p class="list-item-title">${escapeHtml(exercise?.name ?? '—')}</p>
            <p class="list-item-meta">${session ? t('last.on', { date: formatDate(session.date), sets: setsSummary(session.sets) }) : t('last.first')}</p>
            ${step ? `<p class="last-next"><strong>${t('next.title')}:</strong> ${step.text}</p>` : ''}
          </li>`;
      }).join('')}
    </ul>`;
}

async function renderWorkoutForm({ workoutId, planId, repeatId }, isCurrent) {
  const key = window.location.hash;
  const [exercises, plans, workout, plan, allWorkouts, goals, source] = await Promise.all([
    fetchExercises(),
    fetchPlans(),
    workoutId ? fetchWorkout(workoutId) : null,
    planId ? fetchPlan(planId) : null,
    fetchWorkouts(),
    fetchGoals(),
    repeatId ? fetchWorkout(repeatId) : null
  ]);
  const history = allWorkouts.filter((item) => item.id !== workoutId);
  if (!isCurrent()) {
    return;
  }
  if (workoutId && !workout) {
    notFound(t('wo.notFound'));
    return;
  }
  if (planId && !plan) {
    notFound(t('plans.notFound'));
    return;
  }
  if (repeatId && !source) {
    notFound(t('wo.notFound'));
    return;
  }

  const live = !workout;
  const restored = draft?.key === key ? null : storedDraft(key);
  let values;
  if (restored) {
    values = restored.values;
    showToast(t('wo.restored'), 'success');
  } else if (draft?.key === key) {
    values = draft.values;
  } else if (workout) {
    values = { title: workout.title, workoutDate: workout.workout_date, planId: workout.plan_id ?? '', notes: workout.notes ?? '', rpe: workout.rpe ?? '', sets: setsFromWorkout(workout) };
  } else if (source) {
    values = { title: source.title, workoutDate: toIsoDate(new Date()), planId: source.plan_id ?? '', notes: '', rpe: '', sets: setsFromWorkout(source) };
  } else if (plan) {
    values = { title: plan.name, workoutDate: toIsoDate(new Date()), planId: plan.id, notes: '', rpe: '', sets: setsFromPlan(plan) };
  } else {
    values = { title: '', workoutDate: toIsoDate(new Date()), planId: '', notes: '', rpe: '', sets: [{}] };
  }
  storeDraft({ key, values });

  const backHref = workout ? `#/workouts/${workout.id}` : source ? `#/workouts/${source.id}` : plan ? '#/plans' : '#/workouts';
  const heading = workout ? t('wo.edit') : t('wo.new');

  const main = setView(`
    <section>
      <a class="back-link" href="${backHref}">${icon('back')}${t('common.back')}</a>
      <div class="page-head">
        <div>
          <h1>${heading}</h1>
          <p>${plan ? t('wo.fromPlan', { name: escapeHtml(plan.name) }) : source ? t('wo.fromRepeat', { date: formatDate(source.workout_date) }) : t('wo.formHint')}</p>
        </div>
      </div>
      ${exercises.length === 0 ? renderEmpty(t('wo.noExercises'), `<a class="btn" href="#/exercises">${t('nav.exercises')}</a>`) : ''}
      <form class="form card" id="workout-form" novalidate>
        <div class="alert" role="alert"></div>
        <div class="form-row">
          <div class="field">
            <label for="workout-title">${t('wo.title')}</label>
            <input id="workout-title" name="title" type="text" maxlength="80" required value="${escapeHtml(values.title)}">
            <p class="field-error" data-error-for="title"></p>
          </div>
          <div class="field">
            <label for="workout-date">${t('wo.date')}</label>
            <input id="workout-date" name="workoutDate" type="date" required min="${MIN_DATE}" max="${toIsoDate(new Date())}" value="${escapeHtml(values.workoutDate)}">
            <p class="field-error" data-error-for="workoutDate"></p>
          </div>
          <div class="field">
            <label for="workout-plan">${t('wo.plan')}</label>
            <select id="workout-plan" name="planId">
              <option value="">${t('wo.noPlan')}</option>
              ${plans.map((item) => `<option value="${item.id}"${item.id === values.planId ? ' selected' : ''}>${escapeHtml(item.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="last-time" id="last-time"${algo('nextStep')}></div>

        <fieldset class="row-editor">
          <legend>${t('wo.sets')}</legend>
          <p class="field-hint">${t('wo.setsHint')}</p>
          ${live ? '<div class="set-progress" data-set-progress><span class="set-progress-text" data-set-progress-text></span><span class="set-progress-bar"><span data-set-progress-fill></span></span></div>' : ''}
          <div id="set-rows">${values.sets.map((set) => setRow(set, exercises, live)).join('')}</div>
          <p class="field-error" data-error-for="sets"></p>
          <button class="btn btn-ghost btn-small" type="button" data-add-row>${t('wo.addSet')}</button>
        </fieldset>

        <p class="stat-note" id="workout-volume" aria-live="polite"${algo('volume')}></p>

        <div class="field">
          <label for="workout-notes">${t('wo.notes')}</label>
          <textarea id="workout-notes" name="notes" rows="2" maxlength="1000">${escapeHtml(values.notes)}</textarea>
          <p class="field-error" data-error-for="notes"></p>
        </div>
        <div class="field field-narrow">
          <label for="workout-rpe">${t('wo.rpe')}</label>
          <select id="workout-rpe" name="rpe" aria-describedby="workout-rpe-hint">
            <option value="">—</option>
            ${Array.from({ length: 10 }, (_, index) => index + 1).map((n) => `<option value="${n}"${String(values.rpe ?? '') === String(n) ? ' selected' : ''}>${n}</option>`).join('')}
          </select>
          <p class="field-hint" id="workout-rpe-hint">${t('wo.rpeHint')}</p>
          <p class="field-error" data-error-for="rpe"></p>
        </div>

        ${restTimer()}

        <div class="form-actions">
          <button class="btn" type="submit">${workout ? t('common.saveChanges') : t('wo.save')}</button>
          <a class="btn btn-ghost" href="${backHref}" data-cancel>${t('common.cancel')}</a>
        </div>
      </form>
    </section>
  `);

  const form = main.querySelector('#workout-form');
  const rows = main.querySelector('#set-rows');
  const volume = main.querySelector('#workout-volume');
  const lastTime = main.querySelector('#last-time');
  let lastTimeKey = '';

  function refresh() {
    renumberRows(rows, 'wo.removeSet');
    rows.querySelectorAll('[data-row]').forEach((row) => {
      const weight = row.querySelector('[data-field="weightKg"]');
      const exercise = exercises.find((item) => item.id === row.querySelector('[data-field="exerciseId"]').value);
      weight.disabled = exercise?.uses_weight === false && !weight.value;
      weight.placeholder = weight.disabled ? '—' : '';
      weight.title = weight.disabled ? t('ex.noWeight') : '';
    });
    const current = readWorkoutForm(form, rows);
    rows.querySelectorAll('[data-row]').forEach((row, index) => {
      const check = row.querySelector('[data-done]');
      if (check) {
        const ready = setReady(current.sets[index]);
        check.setAttribute('aria-disabled', String(!ready));
        check.title = ready ? '' : t('wo.doneHint');
        if (!ready && current.sets[index].done === '1') {
          markDone(row, false);
          current.sets[index].done = '';
        }
      }
      const record = liveRecord(history, current.workoutDate, current.sets[index]);
      const badge = row.querySelector('[data-record]');
      row.classList.toggle('is-record', Boolean(record));
      badge.hidden = !record;
      badge.textContent = record ? (record.previous ? t('wo.liveRecordWas', { value: recordValue(record.key, record.value), previous: recordValue(record.key, record.previous) }) : t('wo.liveRecord', { value: recordValue(record.key, record.value) })) : '';
      check?.setAttribute('aria-label', t('wo.setDone', { n: index + 1 }));
    });
    storeDraft({ key, values: current });
    if (live) {
      const doneCount = current.sets.filter((set) => set.done === '1').length;
      main.querySelector('[data-set-progress]').hidden = doneCount === 0;
      main.querySelector('[data-set-progress-text]').textContent = doneCount === current.sets.length ? t('wo.allDone') : t('wo.progress', { done: doneCount, total: current.sets.length });
      main.querySelector('[data-set-progress-fill]').style.width = `${(doneCount / Math.max(1, current.sets.length)) * 100}%`;
    }
    const ids = [...new Set(current.sets.map((set) => set.exerciseId).filter(Boolean))];
    const nextKey = `${ids.join(',')}|${current.workoutDate}`;
    if (nextKey !== lastTimeKey) {
      lastTimeKey = nextKey;
      lastTime.innerHTML = renderLastTime(ids, exercises, history, current.workoutDate);
      lastTime.dataset.algoSteps = namedResults(ids.map((id) => ({
        name: exercises.find((item) => item.id === id)?.name ?? '—',
        steps: nextSteps(lastSession(history, id, current.workoutDate))
      }))).join('\n');
    }
    const items = current.sets.map((set) => ({ exercise_id: set.exerciseId, repetitions: set.repetitions, weight_kg: set.weightKg, duration_minutes: set.durationMinutes }));
    volume.dataset.algoSteps = volumeSteps({ workout_items: items.filter((item) => item.repetitions || item.duration_minutes) }, exercises).join('\n');
    volume.textContent = t('wo.volume', { n: formatNumber(workoutVolume({ workout_items: items })) });
  }

  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);

  main.querySelector('[data-add-row]').addEventListener('click', () => {
    if (rows.querySelectorAll('[data-row]').length >= MAX_WORKOUT_SETS) {
      showToast(t('val.setsTooMany', { n: MAX_WORKOUT_SETS }), 'error');
      return;
    }
    // Новата серия копира предишната, за да не се въвежда същото упражнение отново.
    const previous = readRows(rows).at(-1) ?? {};
    rows.insertAdjacentHTML('beforeend', setRow({ ...previous, done: '' }, exercises, live));
    refresh();
    rows.querySelector('[data-row]:last-child [data-field="repetitions"]')?.focus();
  });

  rows.addEventListener('change', (event) => {
    const row = event.target.closest('[data-row]');
    if (event.target.dataset.field === 'exerciseId' && exercises.find((item) => item.id === event.target.value)?.uses_weight === false) {
      row.querySelector('[data-field="weightKg"]').value = '';
    }
  });

  rows.addEventListener('click', (event) => {
    const check = event.target.closest('[data-done]');
    if (check) {
      const row = check.closest('[data-row]');
      const all = [...rows.querySelectorAll('[data-row]')];
      const index = all.indexOf(row);
      const set = readRows(rows)[index];
      if (!setReady(set)) {
        const errors = { ...validateWorkoutSet(set).errors, ...(set.exerciseId ? {} : { exerciseId: t('val.exerciseRequired') }) };
        showRowErrors(rows, all.map((_, i) => (i === index ? errors : {})))?.focus();
        return;
      }
      const done = !row.classList.contains('is-done');
      markDone(row, done);
      showRowErrors(rows, []);
      refresh();
      if (done && rows.querySelector('[data-row]:not(.is-done)')) {
        startRest(main.querySelector('[data-rest-timer]'));
      }
      return;
    }
    const remove = event.target.closest('[data-remove-row]');
    if (!remove) {
      return;
    }
    remove.closest('[data-row]').remove();
    refresh();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const current = readWorkoutForm(form, rows);
    const { valid, errors, setErrors } = validateWorkout(current);
    setFormAlert(form, '');
    showFieldErrors(form, errors);
    const firstRowError = showRowErrors(rows, setErrors);
    if (!valid) {
      if (Object.keys(errors).length === 0) {
        firstRowError?.focus();
      }
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    setBusy(button, true, t('common.saving'));
    try {
      const saved = workout ? await updateWorkout(workout.id, current, workout.workout_items.map((item) => item.id)) : await createWorkout(current);
      storeDraft(null);
      showToast(workout ? t('wo.updated') : t('wo.created'), 'success');
      await afterSave(saved, current, { exercises, history, goals });
      navigate('workouts', saved.id);
    } catch (error) {
      setBusy(button, false);
      setFormAlert(form, translateError(error));
    }
  });

  refresh();
}

export async function renderWorkouts({ params, isCurrent }) {
  const [first, second] = params;
  if (first === 'new') {
    await renderWorkoutForm({ planId: second }, isCurrent);
    return;
  }
  if (first === 'repeat' && second) {
    await renderWorkoutForm({ repeatId: second }, isCurrent);
    return;
  }
  if (first && second === 'edit') {
    await renderWorkoutForm({ workoutId: first }, isCurrent);
    return;
  }
  storeDraft(null);
  if (first) {
    await renderWorkoutDetail(first, isCurrent);
    return;
  }
  await renderWorkoutList(isCurrent);
}
